import ReceiptPrinterEncoder from '@point-of-sale/receipt-printer-encoder';
import { PNG } from 'pngjs';

import { ConnectorError } from './connector-error.ts';

const MOST_ROWS = 8192;

export function toRaster(png: Buffer): Buffer {
    const { data, height, width } = PNG.sync.read(png);
    if (height > MOST_ROWS) {
        throw new ConnectorError(
            'De bon is te lang om als tekening af te drukken. Lees de bestelling op het scherm.',
        );
    }
    const encoder = new ReceiptPrinterEncoder({
        columns: 48,
        imageMode: 'raster',
        language: 'esc-pos',
    });
    return Buffer.from(
        encoder
            .image({ data, height, width }, { algorithm: 'bayer' })
            .encode(),
    );
}
