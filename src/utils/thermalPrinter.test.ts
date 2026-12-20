import { ThermalPrinter } from './thermalPrinter';

describe('ThermalPrinter', () => {
  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
    jest.restoreAllMocks();
  });

  it('prints the receipt in a hidden iframe without opening a new tab', async () => {
    jest.useFakeTimers();
    const printer = new ThermalPrinter();
    jest
      .spyOn(printer as any, 'createReceiptContent')
      .mockReturnValue('Receipt text');
    const open = jest.spyOn(window, 'open').mockReturnValue(null);
    const createElement = jest.spyOn(document, 'createElement');

    await printer.printInvoice({
      invoiceNo: '00000001',
      customerName: 'Test Customer',
      customerContactNumber: '',
      customerAddress: '',
      products: [],
      paymentMethod: [],
      receivedAmount: '0',
      remainingAmount: 0,
      createdDate: '2026-12-20',
    });

    const frame = document.querySelector('iframe');
    expect(frame).not.toBeNull();
    expect(frame!.getAttribute('aria-hidden')).toBe('true');
    expect(createElement).toHaveBeenCalledWith('iframe');
    expect(open).not.toHaveBeenCalled();

    const print = jest.fn();
    Object.defineProperty(frame!.contentWindow, 'focus', { value: jest.fn() });
    Object.defineProperty(frame!.contentWindow, 'print', { value: print });
    jest.advanceTimersByTime(500);
    expect(print).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(1000);
    expect(document.querySelector('iframe')).toBeNull();
  });
});
