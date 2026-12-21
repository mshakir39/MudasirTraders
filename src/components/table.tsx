import React from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  SortingState,
} from '@tanstack/react-table';
import { ChevronDownIcon } from 'lucide-react';
import SearchField from './SearchField';
import Button from './button';
import Dropdown from './dropdown';

interface TableProps<TData> {
  data: TData[];
  columns: ColumnDef<TData>[];
  enableSearch?: boolean;
  enablePagination?: boolean;
  searchPlaceholder?: string;
  searchParentClassName?: string;
  tableParentClassName?: string;
  buttonOnClick?: () => void;
  buttonTitle?: string;
  showButton?: boolean;
  buttonExtraContent?: string;
  secondaryButtonOnClick?: () => void;
  secondaryButtonTitle?: string;
  showSecondaryButton?: boolean;
  stockCost?: number;
  stockQuantity?: number;
  defaultShowStockCost?: boolean;
  pageSize?: number;
  onRowClick?: (row: TData) => void;
  emptyMessage?: string;
  extraGlobalSearchText?: (row: TData) => string;
  customGlobalFilter?: (
    row: any,
    searchText: string,
    filterValue: string
  ) => boolean;
  enableRowVirtualization?: boolean;
  tableBodyHeight?: number;
  minVisibleRows?: number;
  compactLayout?: boolean;
  bodyMaxHeight?: string;
  bodyScrollHeight?: string;
  onBodyScroll?: (e: React.UIEvent<HTMLDivElement>) => void;
  onScrollContainerRef?: (el: HTMLDivElement | null) => void;
  showLoadMoreSentinel?: boolean;
  stickyHeader?: boolean;
  /** When set with onSearchChange, search is controlled (e.g. server-side). */
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  /** Optional server-side pagination state (1-based `page`). */
  serverPagination?: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    onPageSizeChange: (size: number) => void;
    isLoading?: boolean;
  };
  /** Optional server-side sorting state. */
  serverSorting?: {
    sorting: SortingState;
    onSortingChange: (sorting: SortingState) => void;
  };
  /** Extra action controls rendered in the top-right toolbar (e.g. Export CSV). */
  extraToolbarActions?: React.ReactNode;
}

export const Table = <TData extends Record<string, any>>({
  data,
  columns,
  tableParentClassName,
  searchParentClassName,
  enableSearch,
  enablePagination,
  searchPlaceholder,
  showButton,
  buttonTitle,
  buttonOnClick,
  buttonExtraContent,
  showSecondaryButton,
  secondaryButtonTitle,
  secondaryButtonOnClick,
  stockCost,
  stockQuantity,
  defaultShowStockCost = false,
  pageSize: initialPageSize = 10,
  onRowClick,
  emptyMessage = 'No data found',
  extraGlobalSearchText,
  customGlobalFilter,
  enableRowVirtualization = false,
  tableBodyHeight = 600,
  minVisibleRows = 10,
  compactLayout = false,
  bodyMaxHeight,
  bodyScrollHeight,
  onBodyScroll,
  onScrollContainerRef,
  showLoadMoreSentinel = false,
  stickyHeader = false,
  searchValue,
  onSearchChange,
  serverPagination,
  serverSorting,
  extraToolbarActions,
}: TableProps<TData>) => {
  const sectionGap = compactLayout ? 'mt-2' : 'mt-6';
  const scrollableBody = Boolean(bodyScrollHeight || bodyMaxHeight);
  const serverSearch = typeof onSearchChange === 'function';
  const isServerPaginated = Boolean(serverPagination);
  const isServerSorted = Boolean(serverSorting);
  const [internalSorting, setInternalSorting] = React.useState<SortingState>(
    []
  );
  const sorting = isServerSorted ? serverSorting!.sorting : internalSorting;
  const handleSortingChange = React.useCallback(
    (updater: SortingState | ((prev: SortingState) => SortingState)) => {
      if (isServerSorted) {
        const next =
          typeof updater === 'function'
            ? updater(serverSorting!.sorting)
            : updater;
        serverSorting!.onSortingChange(next);
      } else {
        setInternalSorting(updater);
      }
    },
    [isServerSorted, serverSorting]
  );
  const [globalFilter, setGlobalFilter] = React.useState('');
  const searchFieldValue = serverSearch ? (searchValue ?? '') : globalFilter;
  const tableFilter = serverSearch ? '' : globalFilter;
  const [currentPage, setCurrentPage] = React.useState(0);
  const [pageSize, setPageSize] = React.useState(initialPageSize);
  const [containerHeight, setContainerHeight] = React.useState<
    number | undefined
  >(undefined);
  // ✅ Internal state — no more prop dependency or DOM events
  const [showStockCost, setShowStockCost] =
    React.useState(defaultShowStockCost);

  const augmentedColumns = React.useMemo<ColumnDef<TData>[]>(() => {
    if (!extraGlobalSearchText) return columns;
    return [
      ...columns,
      {
        id: '__global_search',
        accessorFn: (row: any) => extraGlobalSearchText?.(row) ?? '',
        header: '',
        cell: () => null,
      } as unknown as ColumnDef<TData>,
    ];
  }, [columns, extraGlobalSearchText]);

  const table = useReactTable({
    data,
    columns: augmentedColumns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    globalFilterFn: (row, _columnId, filterValue) => {
      try {
        let searchText = '';

        if (extraGlobalSearchText) {
          try {
            const hidden = row.getValue('__global_search');
            if (hidden != null) {
              searchText = String(hidden).toLowerCase();
            }
          } catch {
            // Column doesn't exist, fall through to fallback
          }
        }

        if (!searchText) {
          searchText = row
            .getAllCells()
            .filter((c: any) => c.column.id !== '__global_search')
            .map((c: any) => {
              const value = c.getValue?.();
              if (value == null || typeof value === 'object') return '';
              return String(value);
            })
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
        }

        const query = String(filterValue ?? '').toLowerCase();

        if (customGlobalFilter) {
          try {
            return customGlobalFilter(row, searchText, query);
          } catch {
            // fallback to default behavior
          }
        }

        return searchText.includes(query);
      } catch (error) {
        return true;
      }
    },
    manualSorting: isServerSorted,
    manualPagination: isServerPaginated,
    onSortingChange: handleSortingChange,
    onGlobalFilterChange: setGlobalFilter,
    state: {
      sorting,
      globalFilter: tableFilter,
      columnVisibility: { __global_search: false } as any,
    },
  });

  const sortedRows = isServerSorted
    ? table.getRowModel().rows
    : table.getSortedRowModel().rows;
  const activePage = isServerPaginated
    ? Math.max(0, serverPagination!.page - 1)
    : currentPage;
  const activePageSize = isServerPaginated
    ? serverPagination!.pageSize
    : pageSize;
  const totalItems = isServerPaginated
    ? serverPagination!.total
    : sortedRows.length;
  const totalPages = isServerPaginated
    ? Math.max(1, serverPagination!.totalPages)
    : Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const paginatedRows = React.useMemo(() => {
    if (isServerPaginated) return sortedRows;
    const start = currentPage * pageSize;
    const end = start + pageSize;
    return sortedRows.slice(start, end);
  }, [isServerPaginated, sortedRows, currentPage, pageSize]);

  const handlePreviousPage = () => {
    if (isServerPaginated) {
      serverPagination!.onPageChange(Math.max(1, serverPagination!.page - 1));
    } else {
      setCurrentPage((prev) => Math.max(0, prev - 1));
    }
  };

  const handleNextPage = () => {
    if (isServerPaginated) {
      serverPagination!.onPageChange(
        Math.min(totalPages, serverPagination!.page + 1)
      );
    } else {
      setCurrentPage((prev) => Math.min(totalPages - 1, prev + 1));
    }
  };

  const handleGoToPage = (zeroBasedPage: number) => {
    if (isServerPaginated) {
      serverPagination!.onPageChange(zeroBasedPage + 1);
    } else {
      setCurrentPage(zeroBasedPage);
    }
  };

  const handlePageSizeChange = (newSize: number) => {
    if (isServerPaginated) {
      serverPagination!.onPageSizeChange(newSize);
    } else {
      setPageSize(newSize);
      setCurrentPage(0);
    }
  };

  React.useEffect(() => {
    setCurrentPage(0);
  }, [tableFilter, searchFieldValue]);

  React.useEffect(() => {
    setCurrentPage(0);
  }, [sorting]);

  const renderRows = enablePagination ? paginatedRows : sortedRows;

  const scrollParentRef = React.useRef<HTMLDivElement | null>(null);

  const setScrollParentRef = React.useCallback(
    (el: HTMLDivElement | null) => {
      scrollParentRef.current = el;
      if (scrollableBody) {
        onScrollContainerRef?.(el);
      }
    },
    [onScrollContainerRef, scrollableBody]
  );
  const tbodyRef = React.useRef<HTMLTableSectionElement | null>(null);

  const rowVirtualizer = useVirtualizer({
    count: enableRowVirtualization ? renderRows.length : 0,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => 56,
    overscan: 6,
    measureElement:
      typeof window !== 'undefined'
        ? (el: Element) => (el as HTMLElement).getBoundingClientRect().height
        : undefined,
  });

  const virtualItemsLen = enableRowVirtualization
    ? rowVirtualizer.getVirtualItems().length
    : 0;

  React.useEffect(() => {
    if (!enableRowVirtualization) return;
    let target = minVisibleRows * 56;
    try {
      const rows = tbodyRef.current?.querySelectorAll<HTMLTableRowElement>(
        'tr:not([aria-hidden])'
      );
      if (rows && rows.length > 0) {
        let total = 0;
        rows.forEach((r) => {
          total += r.getBoundingClientRect().height;
        });
        const avg = total / rows.length;
        if (!Number.isNaN(avg) && avg > 0) {
          target = avg * minVisibleRows;
        }
      }
    } catch {}
    target = Math.max(tableBodyHeight, Math.ceil(target));
    setContainerHeight(target);
  }, [
    enableRowVirtualization,
    minVisibleRows,
    tableBodyHeight,
    sorting,
    tableFilter,
    pageSize,
    currentPage,
    virtualItemsLen,
  ]);

  const containerStyle = React.useMemo(() => {
    if (!enableRowVirtualization) return undefined;

    if (renderRows.length <= minVisibleRows) {
      return {
        overflowY: 'auto' as const,
      };
    }

    return {
      maxHeight: containerHeight ?? tableBodyHeight,
      minHeight: containerHeight ?? minVisibleRows * 56,
      overflowY: 'auto' as const,
    };
  }, [
    enableRowVirtualization,
    renderRows.length,
    minVisibleRows,
    containerHeight,
    tableBodyHeight,
  ]);

  return (
    <div className={`flex w-full flex-col ${tableParentClassName}`}>
      {/* Header with Search and Button */}
      {(enableSearch ||
        showButton ||
        extraToolbarActions ||
        stockCost !== undefined) && (
        <div
          className={`${sectionGap} flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4`}
        >
          {enableSearch && (
            <div className={`w-full sm:w-80 ${searchParentClassName}`}>
              <SearchField
                value={searchFieldValue}
                onChange={(value) => {
                  if (serverSearch) {
                    onSearchChange?.(value);
                  } else {
                    setGlobalFilter(value);
                  }
                }}
                placeholder={searchPlaceholder}
              />
            </div>
          )}
          <div className='flex flex-wrap items-center gap-2 sm:gap-4'>
            {stockQuantity !== undefined && stockQuantity > 0 && (
              <span className='whitespace-nowrap text-xs font-bold text-gray-500 sm:text-sm'>
                Total Stock Qty: {stockQuantity.toLocaleString()}
              </span>
            )}
            {stockCost !== undefined && stockCost > 0 && (
              <button
                onClick={() => setShowStockCost((prev) => !prev)}
                className='whitespace-nowrap text-xs font-bold text-gray-500 transition-colors hover:text-gray-700 sm:text-sm'
                title={showStockCost ? 'Hide Stock Cost' : 'Show Stock Cost'}
              >
                Total Stock Cost:{' '}
                {showStockCost
                  ? Math.round(stockCost).toLocaleString()
                  : '•••••••'}
              </button>
            )}
            {showSecondaryButton && secondaryButtonOnClick && (
              <Button
                variant='outline'
                text={secondaryButtonTitle || ''}
                onClick={secondaryButtonOnClick}
                style={{ borderColor: '#dc2626', color: '#dc2626' }}
                className='hover:bg-red-50'
              />
            )}
            {buttonExtraContent && (
              <span className='mr-2 text-xs font-medium text-gray-600 sm:text-sm'>
                {buttonExtraContent}
              </span>
            )}
            {extraToolbarActions}
            {showButton && buttonOnClick && (
              <Button
                variant='fill'
                text={buttonTitle || ''}
                onClick={buttonOnClick}
              />
            )}
          </div>
        </div>
      )}

      {/* Table */}
      <div className={`${sectionGap} rounded-lg border border-gray-200`}>
        <div
          className={
            scrollableBody
              ? 'overflow-x-auto overflow-y-scroll'
              : 'overflow-x-auto'
          }
          ref={
            enableRowVirtualization || scrollableBody
              ? setScrollParentRef
              : undefined
          }
          style={{
            ...containerStyle,
            ...(bodyScrollHeight
              ? {
                  height: bodyScrollHeight,
                  maxHeight: bodyScrollHeight,
                  overflowY: 'scroll',
                }
              : scrollableBody && bodyMaxHeight
                ? { maxHeight: bodyMaxHeight }
                : {}),
          }}
          onScroll={scrollableBody ? onBodyScroll : undefined}
        >
          <table className='w-full min-w-[600px] table-fixed sm:min-w-[800px]'>
            {(() => {
              const headerCount =
                table.getHeaderGroups()[0]?.headers.length || columns.length;
              const cols = Array.from({ length: headerCount });
              const pct = `${(100 / headerCount).toFixed(4)}%`;
              return (
                <colgroup>
                  {cols.map((_, i) => (
                    <col key={i} style={{ width: pct }} />
                  ))}
                </colgroup>
              );
            })()}
            <thead
              className={
                stickyHeader ? 'sticky top-0 z-10 bg-gray-50 shadow-sm' : ''
              }
            >
              {table.getHeaderGroups().map((headerGroup) => (
                <tr
                  key={headerGroup.id}
                  className='border-b border-gray-200 bg-gray-50'
                >
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className='overflow-hidden text-ellipsis whitespace-nowrap px-2 py-2 text-left text-xs font-medium text-gray-700 sm:px-3 sm:py-3 sm:text-sm'
                    >
                      {header.isPlaceholder ? null : (
                        <div
                          {...{
                            className: header.column.getCanSort()
                              ? 'cursor-pointer select-none flex items-center gap-1'
                              : '',
                            onClick: header.column.getToggleSortingHandler(),
                          }}
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                          {header.column.getCanSort() && (
                            <ChevronDownIcon
                              className={`h-3 w-3 transition-transform sm:h-4 sm:w-4 ${
                                header.column.getIsSorted() === 'asc'
                                  ? 'rotate-180 text-blue-600'
                                  : header.column.getIsSorted() === 'desc'
                                    ? 'text-blue-600'
                                    : 'text-gray-400'
                              }`}
                            />
                          )}
                        </div>
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody ref={tbodyRef}>
              {enableRowVirtualization && rowVirtualizer
                ? (() => {
                    const virtualItems = rowVirtualizer.getVirtualItems();
                    const totalSize = rowVirtualizer.getTotalSize();
                    const top = virtualItems[0]?.start ?? 0;
                    const bottom =
                      totalSize -
                      (virtualItems[virtualItems.length - 1]?.end ?? 0);
                    return (
                      <>
                        {top > 0 && (
                          <tr aria-hidden>
                            <td
                              colSpan={columns.length}
                              style={{ height: top }}
                            />
                          </tr>
                        )}
                        {virtualItems.map((vi) => {
                          const row = renderRows[vi.index];
                          if (!row) return null;
                          return (
                            <tr
                              key={row.id}
                              onClick={() => onRowClick?.(row.original)}
                              className={`border-b border-gray-200 transition-colors ${
                                vi.index % 2 === 0
                                  ? 'bg-white'
                                  : 'bg-gray-50/50'
                              } ${
                                onRowClick
                                  ? 'cursor-pointer hover:bg-blue-50'
                                  : 'hover:bg-gray-50'
                              }`}
                            >
                              {row.getVisibleCells().map((cell) => (
                                <td
                                  key={cell.id}
                                  className='whitespace-normal break-words px-2 py-2 text-xs text-gray-900 sm:px-3 sm:py-3 sm:text-sm'
                                >
                                  {flexRender(
                                    cell.column.columnDef.cell,
                                    cell.getContext()
                                  )}
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                        {bottom > 0 && (
                          <tr aria-hidden>
                            <td
                              colSpan={columns.length}
                              style={{ height: bottom }}
                            />
                          </tr>
                        )}
                      </>
                    );
                  })()
                : renderRows.map((row, i) => (
                    <tr
                      key={row.id}
                      onClick={() => onRowClick?.(row.original)}
                      className={`border-b border-gray-200 transition-colors ${
                        i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'
                      } ${
                        onRowClick
                          ? 'cursor-pointer hover:bg-blue-50'
                          : 'hover:bg-gray-50'
                      }`}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td
                          key={cell.id}
                          className='whitespace-normal break-words px-2 py-2 text-xs text-gray-900 sm:px-3 sm:py-3 sm:text-sm'
                        >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
            </tbody>
          </table>

          {/* Empty / Loading State */}
          {renderRows.length === 0 && (
            <div className='py-8 text-center text-xs text-gray-500 sm:py-12 sm:text-sm'>
              {serverPagination?.isLoading ? 'Loading...' : emptyMessage}
            </div>
          )}
          {showLoadMoreSentinel && (
            <div
              data-sales-load-sentinel
              className='pointer-events-none h-px w-full shrink-0'
              aria-hidden
            />
          )}
        </div>
      </div>

      {/* Pagination */}
      {enablePagination &&
        (totalPages > 1 || (isServerPaginated && totalItems > 0)) && (
          <div className='mt-3 flex flex-col items-center gap-2 sm:mt-4 sm:flex-row sm:justify-between sm:gap-2'>
            <div className='flex items-center gap-2'>
              <Dropdown
                aria-label='Rows per page'
                variant='compact'
                className='w-auto'
                value={activePageSize}
                onChange={(e) => handlePageSizeChange(Number(e.target.value))}
              >
                {[5, 10, 20, 30, 50].map((size) => (
                  <option key={size} value={size}>
                    Show {size}
                  </option>
                ))}
              </Dropdown>
              <span className='text-xs text-gray-600 sm:text-sm'>entries</span>
            </div>

            <div className='flex items-center gap-1 sm:gap-2'>
              <button
                className='rounded border border-gray-200 px-2 py-1 text-xs transition-colors hover:bg-gray-50 disabled:opacity-50 sm:px-3 sm:py-1 sm:text-sm'
                onClick={handlePreviousPage}
                disabled={activePage === 0 || serverPagination?.isLoading}
              >
                Previous
              </button>
              <div className='flex items-center gap-1'>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNumber: number;
                  if (totalPages <= 5) {
                    pageNumber = i;
                  } else if (activePage < 3) {
                    pageNumber = i;
                  } else if (activePage > totalPages - 4) {
                    pageNumber = totalPages - 5 + i;
                  } else {
                    pageNumber = activePage - 2 + i;
                  }

                  return (
                    <button
                      key={pageNumber}
                      onClick={() => handleGoToPage(pageNumber)}
                      disabled={serverPagination?.isLoading}
                      className={`min-w-[28px] rounded px-1.5 py-1 text-xs sm:min-w-[32px] sm:px-2 sm:py-1 sm:text-sm ${
                        activePage === pageNumber
                          ? 'bg-blue-600 text-white'
                          : 'text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      {pageNumber + 1}
                    </button>
                  );
                })}
              </div>
              <button
                className='rounded border border-gray-200 px-2 py-1 text-xs transition-colors hover:bg-gray-50 disabled:opacity-50 sm:px-3 sm:py-1 sm:text-sm'
                onClick={handleNextPage}
                disabled={
                  activePage >= totalPages - 1 || serverPagination?.isLoading
                }
              >
                Next
              </button>
            </div>

            <div className='text-xs text-gray-600 sm:text-sm'>
              Showing {totalItems === 0 ? 0 : activePage * activePageSize + 1}{' '}
              to {Math.min((activePage + 1) * activePageSize, totalItems)} of{' '}
              {totalItems} entries
            </div>
          </div>
        )}
    </div>
  );
};

export default Table;
