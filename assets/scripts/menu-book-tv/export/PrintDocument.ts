import type { ScreenFormat } from '~/scripts/menu-book-tv/format';

import { UnprintableScreenError } from '~/scripts/menu-book-tv/errors';

export interface PrintedPage {
    readonly format: ScreenFormat;
    readonly image: Blob;
}

export async function printDocument(
    filename: string,
    pages: readonly PrintedPage[],
): Promise<Blob> {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ compress: true, unit: 'mm' });
    pdf.deletePage(1);
    for (const { format, image } of pages) {
        const { page } = format;
        if (page === null) {
            throw new UnprintableScreenError(filename);
        }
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
