import type { ConnectorClient } from './connector-client.ts';
import { type ConnectorConfig, PrinterScheme } from './connector-config.ts';
import { EscPosPrinter } from './esc-pos-printer.ts';
import { IppClient } from './ipp-client.ts';
import { IppPrinter } from './ipp-printer.ts';
import type { PrinterAdapter } from './printer-adapter.ts';
import { ReceiptPdf } from './receipt-pdf.ts';

export function makePrinter(
    printer: URL,
    { browser, cut }: Pick<ConnectorConfig, 'browser' | 'cut'>,
    client: ConnectorClient,
): PrinterAdapter {
    return printer.protocol === PrinterScheme.EscPos
        ? new EscPosPrinter(printer, cut)
        : new IppPrinter(
              new IppClient(printer),
              new ReceiptPdf(client, browser),
          );
}
