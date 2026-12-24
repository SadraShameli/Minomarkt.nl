import type { ScreenFormat } from '~/scripts/menu-book-tv/format';

import { EmptyCaptureError } from '~/scripts/menu-book-tv/errors';

import { CaptureImages } from './CaptureImages';
import { COPY_RULES, copyAsShown } from './PageCopy';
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
        const copy = await copyAsShown(this.element);
        try {
            return await this.draw(copy, signal);
        } finally {
            copy.remove();
        }
    }

    private async draw(
        element: HTMLElement,
        signal: AbortSignal,
    ): Promise<Blob> {
        const { getFontEmbedCSS, toBlob } = await import('html-to-image');
        const drawing = {
            backgroundColor: EXPORT_BACKGROUND,
            imagePlaceholder: EMPTY_IMAGE,
            includeStyleProperties: UsedStyles.collect(element),
        };
        const fontCss = await getFontEmbedCSS(element, drawing);
        const options = {
            ...drawing,
            fontEmbedCSS: `${fontCss}\n${COPY_RULES}`,
        };

        return new CaptureImages(element).embed(async () => {
            signal.throwIfAborted();
            if (PngStream.supported) {
                return new TiledPng(element, this.format, options).render(
                    signal,
                );
            }

            const blob = await toBlob(element, {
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
