import type { ScreenFormat } from '~/scripts/menu-book-tv/format';

import { EmptyCaptureError } from '~/scripts/menu-book-tv/errors';

import { CaptureImages } from './CaptureImages';
import { PngStream } from './PngStream';
import { TiledPng } from './TiledPng';
import { UsedStyles } from './UsedStyles';

const EXPORT_BACKGROUND = '#ffffff';

const EMPTY_IMAGE =
    'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

export class ScreenCapture {
    constructor(
        private readonly element: HTMLElement,
        private readonly format: ScreenFormat,
        private readonly name: string,
    ) {}

    async png(signal: AbortSignal): Promise<Blob> {
        if (this.element.childElementCount === 0) {
            throw new EmptyCaptureError(this.name);
        }

        await document.fonts.ready;
        const options = {
            backgroundColor: EXPORT_BACKGROUND,
            imagePlaceholder: EMPTY_IMAGE,
            includeStyleProperties: UsedStyles.collect(this.element),
        };

        return new CaptureImages(this.element).embed(async () => {
            signal.throwIfAborted();
            if (PngStream.supported) {
                return new TiledPng(this.element, this.format, options).render(
                    signal,
                );
            }

            const { toBlob } = await import('html-to-image');
            const blob = await toBlob(this.element, {
                ...options,
                pixelRatio: this.format.exportScale,
                canvasWidth: this.format.width,
                canvasHeight: this.format.height,
            });
            if (blob === null) {
                throw new EmptyCaptureError(this.name);
            }

            return blob;
        });
    }
}
