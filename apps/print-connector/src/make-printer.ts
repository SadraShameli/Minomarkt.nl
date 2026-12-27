import type { ConnectorClient } from './connector-client.ts';
import { type ConnectorConfig, PrinterScheme } from './connector-config.ts';
import { EscPosPrinter } from './esc-pos-printer.ts';
import { IppClient } from './ipp-client.ts';
import { IppPrinter } from './ipp-printer.ts';
import type { PrinterAdapter } from './printer-adapter.ts';
import { ReceiptDrawing } from './receipt-drawing.ts';

export function makePrinter(
    printer: URL,
    { browser, cut }: Pick<ConnectorConfig, 'browser' | 'cut'>,
    client: ConnectorClient,
): PrinterAdapter {
    const drawing = new ReceiptDrawing(client, browser);
    return printer.protocol === PrinterScheme.EscPos
        ? new EscPosPrinter(printer, cut, drawing)
        : new IppPrinter(new IppClient(printer), drawing);
}
