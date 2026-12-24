import {
    CanvasUnavailableError,
    ImageBlockedError,
    ImageNotLoadedError,
} from '~/scripts/menu-book-tv/errors';
import { request } from '~/scripts/utils';

import { IMAGE_MIME_PREFIX, ImageMime } from './ImageMime';
import { whenLoaded } from './whenLoaded';

const EMBEDDED = 'data:';

export class CaptureImages {
    private readonly embedded = new Map<string, string>();

    constructor(private readonly element: HTMLElement) {}

    async embed<T>(work: () => Promise<T>): Promise<T> {
        const images = this.images();
        try {
            for (const image of images) {
                image.removeAttribute('srcset');
                image.src = await this.dataUrl(image);
                await whenLoaded(image);
            }

            return await work();
        } finally {
            images.forEach((image) => image.removeAttribute('src'));
            this.embedded.clear();
        }
    }

    private images(): HTMLImageElement[] {
        return Array.from(this.element.querySelectorAll('img')).filter(
            (image) => !image.src.startsWith(EMBEDDED),
        );
    }

    private async dataUrl(image: HTMLImageElement): Promise<string> {
        const source = image.currentSrc || image.src;
        const known = this.embedded.get(source);
        if (known !== undefined) {
            return known;
        }

        try {
            await whenLoaded(image);
        } catch {
            throw new ImageNotLoadedError(source, image.alt);
        }
        const url = (await this.original(source)) ?? this.encode(image, source);
        this.embedded.set(source, url);

        return url;
    }

    private async original(source: string): Promise<string | null> {
        try {
            const { blob, ok, status } = await request(
                source,
                async (response) => ({
                    blob: await response.blob(),
                    ok: response.ok,
                    status: response.status,
                }),
            );
            if (!ok) {
                return this.fallback(source, `HTTP ${status}`);
            }
            if (!blob.type.startsWith(IMAGE_MIME_PREFIX)) {
                return this.fallback(source, `type ${blob.type}`);
            }

            return await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result));
                reader.onerror = () => reject(reader.error);
                reader.readAsDataURL(blob);
            });
        } catch (error) {
            return this.fallback(source, String(error));
        }
    }

    private fallback(source: string, reason: string): null {
        console.warn(
            `[Mino TV] ${source} could not be fetched (${reason}); drawing the loaded image instead`,
        );

        return null;
    }

    private encode(image: HTMLImageElement, source: string): string {
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        if (context === null) {
            throw new CanvasUnavailableError();
        }
        context.drawImage(image, 0, 0);

        try {
            return canvas.toDataURL(ImageMime.Png);
        } catch (error) {
            if (
                error instanceof DOMException &&
                error.name === 'SecurityError'
            ) {
                throw new ImageBlockedError(source);
            }
            throw error;
        }
    }
}
