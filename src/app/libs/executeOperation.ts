import { Db, ObjectId } from 'mongodb';
import { connectToMongoDB } from './connectToMongoDB';
import { normalizeSeriesForMatching } from '@/utils/seriesNormalization';

// ✅ Reusable serializer — removes duplicate code
function serializeDoc(doc: any): Record<string, any> {
  const result: Record<string, any> = {};
  for (const key in doc) {
    result[key === '_id' ? 'id' : key] =
      key === '_id' ? doc[key].toString() : doc[key];
  }
  return result;
}

/**
 * Brand-scoped stock document & series matcher.
 * Always filters by `brandName` first when provided so identical series names
 * across different brands (e.g. N70 across Exide/Phoenix/AGS) never collide.
 */
async function findMatchingStockDocAndSeries(
  db: Db,
  collectionName: string,
  series: string,
  brandName?: string
): Promise<{ stockDoc: any; seriesStock: any } | null> {
  const trimmedBrand = brandName ? String(brandName).trim() : '';
  const exactFilter: Record<string, any> = { 'seriesStock.series': series };
  if (trimmedBrand) {
    exactFilter.brandName = trimmedBrand;
  }

  let stockDoc = await db.collection(collectionName).findOne(exactFilter);

  // Fallback 1: exact series match within case-insensitive brand if provided
  if (!stockDoc && trimmedBrand) {
    const escapedBrand = trimmedBrand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    stockDoc = await db.collection(collectionName).findOne({
      brandName: { $regex: `^${escapedBrand}$`, $options: 'i' },
      'seriesStock.series': series,
    });
  }

  // Fallback 2: normalized series matching scoped to brand (or all brands only if brandName omitted)
  if (!stockDoc) {
    const normalizedTarget = normalizeSeriesForMatching(series);
    const brandQuery: Record<string, any> = trimmedBrand
      ? {
          brandName: {
            $regex: `^${trimmedBrand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
            $options: 'i',
          },
        }
      : {};

    const candidates = await db
      .collection(collectionName)
      .find(brandQuery)
      .toArray();

    for (const candidate of candidates) {
      if (Array.isArray(candidate.seriesStock)) {
        const match = candidate.seriesStock.find(
          (item: any) =>
            normalizeSeriesForMatching(String(item.series || '')) ===
            normalizedTarget
        );
        if (match) {
          return { stockDoc: candidate, seriesStock: match };
        }
      }
    }

    // Final legacy fallback if brandName was provided but didn't match DB brand casing/naming
    if (trimmedBrand) {
      const exactAnyBrand = await db
        .collection(collectionName)
        .findOne({ 'seriesStock.series': series });
      if (exactAnyBrand && Array.isArray(exactAnyBrand.seriesStock)) {
        const match = exactAnyBrand.seriesStock.find(
          (item: any) => item.series === series
        );
        if (match) {
          return { stockDoc: exactAnyBrand, seriesStock: match };
        }
      }
    }

    return null;
  }

  const seriesStock = Array.isArray(stockDoc.seriesStock)
    ? stockDoc.seriesStock.find(
        (item: any) =>
          item.series === series ||
          normalizeSeriesForMatching(String(item.series || '')) ===
            normalizeSeriesForMatching(series)
      )
    : null;

  return seriesStock ? { stockDoc, seriesStock } : null;
}

export async function executeOperation(
  collectionName: string,
  operation: string,
  document: any | null = null
) {
  try {
    const db = await connectToMongoDB();

    if (!db) {
      throw new Error('Failed to connect to database');
    }

    // ❌ REMOVED: listCollections check — MongoDB auto-creates collections on insert
    // This was running on every single request and costing ~30-50ms

    // Handle users collection specially
    if (collectionName === 'users' && document) {
      const existingUser = await db
        .collection(collectionName)
        .findOne({ id: document.id });

      if (existingUser) {
        await db
          .collection(collectionName)
          .updateOne({ id: document.id }, { $set: document });
        return;
      } else {
        await db.collection(collectionName).insertOne(document);
        return;
      }
    }

    if (document) {
      const brandName = document?.brandName;
      const series = document?.series;

      switch (operation) {
        case 'insertOne':
          return await db.collection(collectionName).insertOne(document);

        case 'insertMany':
          return await db.collection(collectionName).insertMany(document);

        case 'insertStock':
          const existingDocument = await db
            .collection(collectionName)
            .findOne({ brandName: document.brandName });

          if (existingDocument) {
            return await db.collection(collectionName).updateOne(
              { brandName: document.brandName },
              {
                $addToSet: {
                  seriesStock: {
                    $each: [
                      {
                        series: document.seriesStock[0].series,
                        productCost:
                          parseFloat(document.seriesStock[0].productCost) || 0,
                        inStock: parseInt(document.seriesStock[0].inStock) || 0,
                        soldCount: 0,
                        createdDate: new Date(),
                      },
                    ],
                  },
                },
              }
            );
          } else {
            const stockDocument = {
              ...document,
              seriesStock: document.seriesStock.map((stock: any) => ({
                ...stock,
                productCost: parseFloat(stock.productCost) || 0,
                inStock: parseInt(stock.inStock) || 0,
                soldCount: parseInt(stock.soldCount) || 0,
              })),
            };
            return await db.collection(collectionName).insertOne(stockDocument);
          }

        case 'updateSeries':
          return await db
            .collection(collectionName)
            .updateMany(
              { brandName },
              { $addToSet: { series: { $each: [series] } } }
            );

        case 'updateStock':
          const inStock = document.inStock;
          const productCost = document.productCost;
          return await db.collection(collectionName).updateMany(
            { brandName },
            {
              $addToSet: {
                seriesStock: { $each: [{ series, productCost, inStock }] },
              },
            }
          );

        case 'updateStockQuantity':
        case 'updateStockAndSoldCount': {
          const qty = parseInt(document.quantity, 10) || 0;
          if (qty <= 0) {
            throw new Error(`Invalid stock quantity: ${document.quantity}`);
          }

          const matched = await findMatchingStockDocAndSeries(
            db,
            collectionName,
            series,
            brandName
          );

          if (!matched) {
            throw new Error(
              `Series '${series}'${brandName ? ` for brand '${brandName}'` : ''} not found in stock.`
            );
          }

          const { stockDoc, seriesStock } = matched;

          // Atomic conditional decrement scoped by exact stock document _id + series + sufficient stock
          const updateResult = await db.collection(collectionName).updateOne(
            {
              _id: stockDoc._id,
              seriesStock: {
                $elemMatch: {
                  series: seriesStock.series,
                  inStock: { $gte: qty },
                },
              },
            },
            {
              $inc: {
                'seriesStock.$.inStock': -qty,
                'seriesStock.$.soldCount': qty,
              },
              $set: {
                'seriesStock.$.updatedDate': new Date().toISOString(),
              },
            }
          );

          if (updateResult.modifiedCount === 0) {
            // Re-read current stock for accurate error message
            const currentInStock = parseInt(seriesStock.inStock, 10) || 0;
            if (currentInStock <= 0) {
              throw new Error(
                `Stock for series '${series}' is already depleted.`
              );
            }
            throw new Error(
              `Insufficient stock for series '${series}'. Available stock: ${currentInStock}`
            );
          }

          return updateResult;
        }

        case 'restoreStockFromInvoice':
        case 'addStockAndDecrementSoldCount': {
          const restoreQuantity = parseInt(document.quantity, 10) || 0;
          const targetSeries = document.series;

          if (restoreQuantity <= 0) {
            throw new Error(`Invalid restore quantity: ${document.quantity}`);
          }

          const matched = await findMatchingStockDocAndSeries(
            db,
            collectionName,
            targetSeries,
            brandName
          );

          if (!matched) {
            throw new Error(
              `Series '${targetSeries}'${brandName ? ` for brand '${brandName}'` : ''} not found in stock.`
            );
          }

          const { stockDoc, seriesStock } = matched;
          const currentSoldCount = parseInt(seriesStock.soldCount, 10) || 0;
          const soldDecrement = Math.min(currentSoldCount, restoreQuantity);

          return await db.collection(collectionName).updateOne(
            {
              _id: stockDoc._id,
              'seriesStock.series': seriesStock.series,
            },
            {
              $inc: {
                'seriesStock.$.inStock': restoreQuantity,
                'seriesStock.$.soldCount': -soldDecrement,
              },
              $set: {
                'seriesStock.$.updatedDate': new Date().toISOString(),
              },
            }
          );
        }

        case 'updateSeriesStock':
          const stock = parseInt(document.seriesStock[0].inStock) || 0;
          const cost = parseFloat(document.seriesStock[0].productCost) || 0;
          const soldCount = parseInt(document.seriesStock[0].soldCount) || 0;
          const ser = document.seriesStock[0].series;
          return await db.collection(collectionName).updateMany(
            { brandName, 'seriesStock.series': ser },
            {
              $set: {
                'seriesStock.$.inStock': stock,
                'seriesStock.$.productCost': cost,
                'seriesStock.$.soldCount': soldCount,
                'seriesStock.$.updatedDate':
                  document.seriesStock[0].updatedDate,
              },
            }
          );

        case 'deleteSeriesStock':
          const existingStock = await db.collection(collectionName).findOne({
            brandName,
            'seriesStock.series': series,
          });

          if (!existingStock) {
            throw new Error(
              `Series '${series}' not found in stock for brand '${brandName}'`
            );
          }

          return await db.collection(collectionName).updateOne({ brandName }, {
            $pull: { seriesStock: { series: series } },
          } as any);

        case 'updateOne':
          if (collectionName === 'categories' && document.data) {
            const id = new ObjectId(document.id);
            return await db
              .collection(collectionName)
              .updateOne(
                { _id: id },
                { $set: { ...document.data, addedDate: new Date() } }
              );
          } else {
            const rawId = document.documentId || document._id || document.id;
            if (!rawId)
              throw new Error('Missing document identifier for updateOne');
            const id = new ObjectId(rawId);
            const { documentId, _id, id: _plainId, ...updateFields } = document;
            return await db
              .collection(collectionName)
              .updateOne(
                { _id: id },
                { $set: { ...updateFields, addedDate: new Date() } }
              );
          }

        case 'delete':
          const deleteId = new ObjectId(document.documentId);
          return await db
            .collection(collectionName)
            .deleteOne({ _id: deleteId });

        case 'deleteOne':
          return await db.collection(collectionName).deleteOne(document);

        case 'isExist':
          const existResult = await db
            .collection(collectionName)
            .findOne(document);
          return existResult !== null;

        case 'upsert':
          if ('_id' in document) {
            const docExists = await db
              .collection(collectionName)
              .findOne({ _id: document._id });
            if (docExists) {
              return await db
                .collection(collectionName)
                .updateOne({ _id: document._id }, { $set: document });
            } else {
              return await db.collection(collectionName).insertOne(document);
            }
          } else {
            return await db.collection(collectionName).insertOne(document);
          }

        case 'isSeriesExistInStock':
          const field = document.field;
          const value = document.value;
          const found = await db
            .collection(collectionName)
            .findOne({ 'seriesStock.series': value });
          return found !== null;

        case 'findOne':
          const doc = await db.collection(collectionName).findOne(document);
          return doc ? serializeDoc(doc) : null;

        case 'find':
          const docs = await db
            .collection(collectionName)
            .find(document || {})
            .toArray();
          return docs.map(serializeDoc);

        // ✅ NEW: server-side pagination — MongoDB does sort/skip/limit
        case 'findPaginated': {
          const filter = document?.filter || {};
          const sort = document?.sort || { _id: -1 };
          const skip = document?.skip || 0;
          const limit = document?.limit;

          const query = db
            .collection(collectionName)
            .find(filter)
            .sort(sort)
            .skip(skip);

          if (limit) {
            query.limit(limit);
          }

          const [results, total] = await Promise.all([
            query.toArray(),
            db.collection(collectionName).countDocuments(filter),
          ]);

          return {
            docs: results.map(serializeDoc),
            total,
          };
        }

        default:
          throw new Error(`Invalid operation: ${operation}`);
      }
    } else {
      switch (operation) {
        case 'findAll':
          const documents = await db
            .collection(collectionName)
            .find()
            .toArray();
          return documents.map(serializeDoc);

        case 'find':
          const findDocs = await db
            .collection(collectionName)
            .find({})
            .toArray();
          return findDocs.map(serializeDoc);

        case 'findLast':
          const lastDoc = await db
            .collection(collectionName)
            .findOne({}, { sort: { _id: -1 } });
          return lastDoc ? serializeDoc(lastDoc) : null;

        default:
          throw new Error(`Invalid operation: ${operation}`);
      }
    }
  } catch (error) {
    console.error('❌ Database operation error:', error);
    if (process.env.NODE_ENV === 'production' && operation === 'findAll') {
      console.warn('⚠️ Build-time database error, returning empty array');
      return [];
    }
    throw error;
  }
}
