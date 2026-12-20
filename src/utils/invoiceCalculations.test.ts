import { describe, expect, it } from '@jest/globals';
import {
  calculateInvoiceAmounts,
  calculateNormalInvoiceAmounts,
  validateCalculationData,
} from './invoiceCalculations';

describe('invoiceCalculations', () => {
  it('calculates a normal paid invoice with scrap battery trade-in', () => {
    const result = calculateNormalInvoiceAmounts(
      [{ totalPrice: 20000 }],
      4000,
      16000
    );

    expect(result.totalAmount).toBe(20000);
    expect(result.batteriesAmount).toBe(4000);
    expect(result.receivedAmount).toBe(16000);
    expect(result.remainingAmount).toBe(0);
    expect(result.paymentStatus).toBe('paid');
  });

  it('excludes charging services and scrap battery rows from new items total', () => {
    const result = calculateNormalInvoiceAmounts(
      [
        { totalPrice: 15000 },
        { totalPrice: 500, isChargingService: true },
        { totalPrice: 3000, isScrapBattery: true },
      ],
      0,
      5000
    );

    expect(result.newItemsAmount).toBe(15000);
    expect(result.totalAmount).toBe(15000);
    expect(result.remainingAmount).toBe(10000);
    expect(result.paymentStatus).toBe('partial');
  });

  it('consolidates pending invoice remaining amounts with new products', () => {
    const result = calculateInvoiceAmounts({
      pendingInvoices: [
        { remainingAmount: 5000, totalAmount: 10000, receivedAmount: 5000 },
        { remainingAmount: 3000, totalAmount: 3000, receivedAmount: 0 },
      ],
      newProducts: [{ totalPrice: 12000 }],
      batteriesRate: 2000,
      receivedAmount: 10000,
    });

    expect(result.consolidatedAmount).toBe(8000);
    expect(result.newItemsAmount).toBe(12000);
    expect(result.totalAmount).toBe(20000);
    expect(result.remainingAmount).toBe(8000);
    expect(result.paymentStatus).toBe('partial');
    expect(result.breakdown.previousAmounts).toEqual([5000, 3000]);
  });

  it('falls back to previousAmounts when pendingInvoices is omitted', () => {
    const result = calculateInvoiceAmounts({
      previousAmounts: [2500, 1500],
      newProducts: [{ totalPrice: 6000 }],
      receivedAmount: 0,
    });

    expect(result.consolidatedAmount).toBe(4000);
    expect(result.totalAmount).toBe(10000);
    expect(result.remainingAmount).toBe(10000);
    expect(result.paymentStatus).toBe('pending');
  });

  it('validates negative product prices, quantities, battery rates, and received amounts', () => {
    const invalid = validateCalculationData({
      newProducts: [{ totalPrice: -100, quantity: -2 }],
      batteriesRate: -50,
      receivedAmount: -10,
    });

    expect(invalid.isValid).toBe(false);
    expect(invalid.errors).toHaveLength(4);

    const valid = validateCalculationData({
      newProducts: [{ totalPrice: 15000, quantity: 1 }],
      batteriesRate: 2500,
      receivedAmount: 12500,
    });

    expect(valid.isValid).toBe(true);
    expect(valid.errors).toHaveLength(0);
  });
});
