import type { ConnectorClient } from '~/print-connector/ConnectorClient';
import type { ConnectorConfig } from '~/print-connector/ConnectorConfig';
import type { PrinterAdapter } from '~/print-connector/PrinterAdapter';
import type { PrinterScheme as Scheme } from '~/printing/protocol';

import { ConnectorError } from '~/print-connector/ConnectorError';
import { EscPosPrinter } from '~/print-connector/EscPosPrinter';
import { IppClient } from '~/print-connector/IppClient';
import { IppPrinter } from '~/print-connector/IppPrinter';
import { ReceiptPdf } from '~/print-connector/ReceiptPdf';
import { PrinterScheme } from '~/printing/protocol';

type PrinterBuilder = (
    config: ConnectorConfig,
    client: ConnectorClient,
    uri: URL,
) => PrinterAdapter;

export class PrinterFactory {
    private static readonly ipp: PrinterBuilder = (config, client, uri) =>
        new IppPrinter(
            new IppClient(uri),
            new ReceiptPdf(client, config.browser),
        );
    private static readonly registry: Readonly<Record<Scheme, PrinterBuilder>> =
        {
            [PrinterScheme.Ipp]: PrinterFactory.ipp,
            [PrinterScheme.SecureIpp]: PrinterFactory.ipp,
            [PrinterScheme.EscPos]: (config, _client, uri) =>
                new EscPosPrinter(uri, config.cut),
        };

    static create(
        config: ConnectorConfig,
        client: ConnectorClient,
    ): PrinterAdapter {
        const uri = config.printer;
        if (!uri) throw new ConnectorError('Geen printeradres ingesteld.');
        const scheme = Object.values(PrinterScheme).find(
            (value) => value === uri.protocol,
        );
        if (!scheme)
            throw new ConnectorError(
                'Dit printerprotocol wordt niet ondersteund.',
            );
        return PrinterFactory.registry[scheme](config, client, uri);
    }
}
