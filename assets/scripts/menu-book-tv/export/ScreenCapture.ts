import {
    EmptyCaptureError,
    UnreadableCaptureError,
} from '~/scripts/menu-book-tv/errors';
import { ScreenFormat } from '~/scripts/menu-book-tv/format';

import { CaptureImages } from './CaptureImages';
import { PngStream } from './PngStream';
import { TiledPng } from './TiledPng';

const EXPORT_BACKGROUND = '#ffffff';

const EMPTY_IMAGE =
    'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export class ScreenCapture {
    constructor(
        readonly element: HTMLElement,
        readonly format: ScreenFormat,
        readonly stem: string,
        readonly document: string,
    ) {}

    static fromElement(element: HTMLElement): ScreenCapture {
        const { minoTvCapture, minoTvDocument, minoTvFormat } = element.dataset;
        const format = ScreenFormat.fromKey(minoTvFormat);
        if (!minoTvCapture || !minoTvDocument || format === null) {
            throw new UnreadableCaptureError();
        }
        return new ScreenCapture(
            element,
            format,
            minoTvCapture,
            minoTvDocument,
        );
    }

    get filename(): string {
        return this.format.fileType.filename(this.stem);
    }

    async png(): Promise<Blob> {
        if (this.element.childElementCount === 0) {
            throw new EmptyCaptureError(this.filename);
        }

        await document.fonts.ready;
        const options = {
            backgroundColor: EXPORT_BACKGROUND,
            imagePlaceholder: EMPTY_IMAGE,
        };

        return new CaptureImages(this.element).embed(async () => {
            if (PngStream.supported) {
                return new TiledPng(
                    this.element,
                    this.format,
                    options,
                ).render();
            }

            const { toBlob } = await import('html-to-image');
            const blob = await toBlob(this.element, {
                ...options,
                pixelRatio: this.format.exportScale,
                canvasWidth: this.format.width,
                canvasHeight: this.format.height,
            });
            if (blob === null) {
                throw new EmptyCaptureError(this.filename);
            }

            return blob;
        });
    }
}
