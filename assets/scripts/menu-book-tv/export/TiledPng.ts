import type { Options } from 'html-to-image/lib/types';

import type { ScreenFormat } from '~/scripts/menu-book-tv/format';

import { CanvasUnavailableError } from '~/scripts/menu-book-tv/errors';

import { PngStream } from './PngStream';

const STRIP_PIXELS = 2_000_000;

export class TiledPng {
    constructor(
        private readonly element: HTMLElement,
        private readonly format: ScreenFormat,
        private readonly options: Options & { backgroundColor: string },
    ) {}

    async render(signal: AbortSignal): Promise<Blob> {
        const { exportScale, height, width } = this.format;
        const pixelWidth = Math.floor(width * exportScale);
        const pixelHeight = Math.floor(height * exportScale);
        const stripRows = Math.max(1, Math.floor(STRIP_PIXELS / pixelWidth));
        const picture = await this.picture();
        const png = new PngStream(pixelWidth, pixelHeight);
        const canvas = document.createElement('canvas');
        canvas.width = pixelWidth;
        canvas.height = stripRows;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (context === null) {
            throw new CanvasUnavailableError();
        }

        for (let top = 0; top < pixelHeight; top += stripRows) {
            signal.throwIfAborted();
            const rows = Math.min(stripRows, pixelHeight - top);
            context.fillStyle = this.options.backgroundColor;
            context.fillRect(0, 0, pixelWidth, stripRows);
            context.drawImage(
                picture,
                0,
                -top,
                pixelWidth,
                height * exportScale,
            );
            await png.addRows(
                context.getImageData(0, 0, pixelWidth, rows).data,
                rows,
            );
        }
        canvas.width = 0;
        canvas.height = 0;

        return png.finish();
    }

    private async picture(): Promise<HTMLImageElement> {
        const { height, width } = this.format;
        const { getFontEmbedCSS, toSvg } = await import('html-to-image');
        const picture = new Image(width, height);
        picture.src = await toSvg(this.element, {
            ...this.options,
            fontEmbedCSS: await getFontEmbedCSS(this.element, this.options),
            height,
            width,
        });
        await picture.decode();

        return picture;
    }
}
