import type { Options } from 'html-to-image/lib/types';

import type { ScreenFormat } from '~/scripts/menu-book-tv/format';

import { CanvasUnavailableError } from '~/scripts/menu-book-tv/errors';

import { DisposableImage } from './DisposableImage';
import { PngStream } from './PngStream';
import { releaseBytes } from './releaseBytes';

const STRIP_PIXELS = 2_000_000;

export class TiledPng {
    constructor(
        private readonly element: HTMLElement,
        private readonly format: ScreenFormat,
        private readonly options: Options & { backgroundColor: string },
    ) {}

    async render(signal: AbortSignal): Promise<Blob> {
        const { height, pixelHeight, pixelWidth, width } = this.format;
        const stripRows = Math.max(1, Math.floor(STRIP_PIXELS / pixelWidth));
        const url = await this.svg();
        const png = new PngStream(pixelWidth, pixelHeight);
        const picture = new DisposableImage(width, height);
        try {
            await picture.load(url);
            for (let top = 0; top < pixelHeight; top += stripRows) {
                signal.throwIfAborted();
                const rows = Math.min(stripRows, pixelHeight - top);
                const { data } = this.strip(picture.element, top, rows);
                await png.addRows(data, rows);
                releaseBytes(data);
            }

            return await png.finish();
        } catch (error) {
            await png.cancel();
            throw error;
        } finally {
            picture.dispose();
        }
    }

    private strip(
        picture: HTMLImageElement,
        top: number,
        rows: number,
    ): ImageData {
        const { exportScale, height, pixelWidth } = this.format;
        const canvas = document.createElement('canvas');
        canvas.width = pixelWidth;
        canvas.height = rows;
        const context = canvas.getContext('2d');
        if (context === null) {
            throw new CanvasUnavailableError();
        }

        try {
            context.fillStyle = this.options.backgroundColor;
            context.fillRect(0, 0, pixelWidth, rows);
            context.drawImage(
                picture,
                0,
                -top,
                pixelWidth,
                height * exportScale,
            );

            return context.getImageData(0, 0, pixelWidth, rows);
        } finally {
            canvas.width = 0;
            canvas.height = 0;
        }
    }

    private async svg(): Promise<string> {
        const { height, width } = this.format;
        const { getFontEmbedCSS, toSvg } = await import('html-to-image');

        return toSvg(this.element, {
            ...this.options,
            fontEmbedCSS: await getFontEmbedCSS(this.element, this.options),
            height,
            width,
        });
    }
}
