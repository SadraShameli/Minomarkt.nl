import type { Labels } from '~/scripts/menu-book-tv/menu';

import {
    ScreenCaptureError,
    UnprintableScreenError,
} from '~/scripts/menu-book-tv/errors';
import { FileType } from '~/scripts/menu-book-tv/format';
import { MenuLabel } from '~/scripts/menu-book-tv/menu';

import type { ScreenCapture } from './ScreenCapture';

const DOWNLOAD_URL_LIFETIME_MS = 40_000;

export class ScreenExport {
    constructor(private readonly labels: Labels) {}

    async preview(capture: ScreenCapture): Promise<string | null> {
        try {
            return URL.createObjectURL(await this.file(capture));
        } catch (error) {
            this.reportFailure(error);
            return null;
        }
    }

    async download(
        capture: ScreenCapture,
        fileTypes: readonly FileType[],
    ): Promise<void> {
        try {
            for (const fileType of fileTypes) {
                this.save(
                    await this.file(capture, fileType),
                    fileType.filename(capture.stem),
                );
            }
        } catch (error) {
            this.reportFailure(error);
        }
    }

    async downloadAll(captures: readonly ScreenCapture[]): Promise<void> {
        try {
            const documents = new Map<string, ScreenCapture[]>();
            for (const capture of captures) {
                if (capture.format.page === null) {
                    this.save(await this.file(capture), capture.filename);
                } else {
                    documents.set(capture.document, [
                        ...(documents.get(capture.document) ?? []),
                        capture,
                    ]);
                }
            }
            for (const [document, pages] of documents) {
                this.save(
                    await this.printDocument(pages),
                    FileType.Pdf.filename(document),
                );
            }
        } catch (error) {
            this.reportFailure(error);
        }
    }

    private async file(
        capture: ScreenCapture,
        fileType: FileType = capture.format.fileType,
    ): Promise<Blob> {
        if (fileType.paged) {
            return this.printDocument([capture]);
        }
        return capture.png();
    }

    private async printDocument(
        pages: readonly ScreenCapture[],
    ): Promise<Blob> {
        const { jsPDF } = await import('jspdf');
        const pdf = new jsPDF({ compress: true, unit: 'mm' });
        pdf.deletePage(1);
        for (const capture of pages) {
            const page = capture.format.page;
            if (page === null) {
                throw new UnprintableScreenError(capture.filename);
            }
            pdf.addPage(page.size, page.orientation);
            pdf.addImage(
                new Uint8Array(await (await capture.png()).arrayBuffer()),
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

    private save(file: Blob, filename: string): void {
        const url = URL.createObjectURL(file);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(
            () => URL.revokeObjectURL(url),
            DOWNLOAD_URL_LIFETIME_MS,
        );
    }

    private reportFailure(error: unknown): void {
        console.error('[Mino TV] screen capture failed', error);
        const detail = error instanceof ScreenCaptureError ? error.message : '';
        window.alert(
            [this.labels.text(MenuLabel.ScreenCaptureFailed), detail]
                .filter((part) => part !== '')
                .join('\n\n'),
        );
    }
}
