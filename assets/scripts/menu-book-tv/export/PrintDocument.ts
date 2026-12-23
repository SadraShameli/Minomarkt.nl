import type { PrintPage, ScreenFormat } from '~/scripts/menu-book-tv/format';

import { UnprintableScreenError } from '~/scripts/menu-book-tv/errors';

import { PdfFile } from './PdfFile';
import { pngImageData } from './PngImageData';
import { PngStream } from './PngStream';

export interface PrintedPage {
    readonly format: ScreenFormat;
    readonly image: Blob;
}

function sheetOf(filename: string, { page }: ScreenFormat): PrintPage {
    if (page === null) {
        throw new UnprintableScreenError(filename);
    }

    return page;
}

async function unpackedDocument(
    filename: string,
    pages: readonly PrintedPage[],
): Promise<Blob> {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ compress: true, unit: 'mm' });
    pdf.deletePage(1);
    for (const { format, image } of pages) {
        const page = sheetOf(filename, format);
        pdf.addPage(page.size, page.orientation);
        pdf.addImage(
            new Uint8Array(await image.arrayBuffer()),
            'PNG',
            0,
            0,
            page.width,
            page.height,
            undefined,
            'FAST',
        );
    }

    return pdf.output('blob');
}

export async function printDocument(
    filename: string,
    pages: readonly PrintedPage[],
): Promise<Blob> {
    if (!PngStream.supported) {
        return unpackedDocument(filename, pages);
    }

    const pdf = new PdfFile();
    for (const { format, image } of pages) {
        pdf.addPage(sheetOf(filename, format), {
            data: await pngImageData(image),
            height: format.pixelHeight,
            width: format.pixelWidth,
        });
    }

    return pdf.finish();
}
