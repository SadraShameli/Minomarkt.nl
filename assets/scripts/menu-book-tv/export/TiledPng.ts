import type { Options } from 'html-to-image/lib/types';

import type { ScreenFormat } from '~/scripts/menu-book-tv/format';

import { CanvasUnavailableError } from '~/scripts/menu-book-tv/errors';

import { PngStream } from './PngStream';

const STRIP_PIXELS = 2_000_000;

export class TiledPng {
    constructor(
        private readonly element: HTMLElement,
        private readonly format: ScreenFormat,
        private readonly options: Options,
    ) {}

    async render(): Promise<Blob> {
        const { toCanvas, getFontEmbedCSS } = await import('html-to-image');
        const { exportScale, height, width } = this.format;
        const pixelWidth = Math.floor(width * exportScale);
        const pixelHeight = Math.floor(height * exportScale);
        const stripHeight = this.stripHeight();
        const fontEmbedCSS = await getFontEmbedCSS(this.element, this.options);
        const png = new PngStream(pixelWidth, pixelHeight);

        for (let top = 0; top < height; top += stripHeight) {
            const canvas = await toCanvas(this.element, {
                ...this.options,
                fontEmbedCSS,
                width,
                height: stripHeight,
                canvasWidth: width,
                canvasHeight: stripHeight,
                pixelRatio: exportScale,
                style: {
                    height: `${height}px`,
                    transform: `translateY(-${top}px)`,
                    transformOrigin: '0 0',
                },
            });
            const rows = Math.min(
                canvas.height,
                pixelHeight - top * exportScale,
            );
            const context = canvas.getContext('2d', {
                willReadFrequently: true,
            });
            if (context === null) {
                throw new CanvasUnavailableError();
            }
            await png.addRows(
                context.getImageData(0, 0, pixelWidth, rows).data,
                rows,
            );
            canvas.width = 0;
            canvas.height = 0;
        }

        return png.finish();
    }

    private stripHeight(): number {
        const { exportScale, width } = this.format;
        const target = Math.floor(
            STRIP_PIXELS / (width * exportScale * exportScale),
        );
        for (let height = Math.max(1, target); height > 1; height--) {
            if (Number.isInteger(height * exportScale)) {
                return height;
            }
        }

        return 1;
    }
}
