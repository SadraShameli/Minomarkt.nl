import {
    CanvasUnavailableError,
    ImageBlockedError,
    ImageNotLoadedError,
    ImageWithoutSizeError,
} from '~/scripts/menu-book-tv/errors';

import { IMAGE_MIME_PREFIX, ImageMime } from './ImageMime';

const EMBEDDED = 'data:';

interface Original {
    image: HTMLImageElement;
    src: string | null;
    srcset: string | null;
}

export class CaptureImages {
    private readonly embedded = new Map<string, string>();

    constructor(private readonly element: HTMLElement) {}

    async embed<T>(work: () => Promise<T>): Promise<T> {
        const originals: Original[] = [];
        try {
            for (const image of this.images()) {
                originals.push({
                    image,
                    src: image.getAttribute('src'),
                    srcset: image.getAttribute('srcset'),
                });
                image.removeAttribute('srcset');
                image.src = await this.dataUrl(image);
                await image.decode();
            }

            return await work();
        } finally {
            for (const { image, src, srcset } of originals) {
                this.restore(image, 'src', src);
                this.restore(image, 'srcset', srcset);
            }
        }
    }

    private images(): HTMLImageElement[] {
        return Array.from(this.element.querySelectorAll('img')).filter(
            (image) => !image.src.startsWith(EMBEDDED),
        );
    }

    private restore(
        image: HTMLImageElement,
        attribute: string,
        value: string | null,
    ): void {
        if (value === null) {
            image.removeAttribute(attribute);
        } else {
            image.setAttribute(attribute, value);
        }
    }

    private async dataUrl(image: HTMLImageElement): Promise<string> {
        const source = image.currentSrc || image.src;
        const known = this.embedded.get(source);
        if (known !== undefined) {
            return known;
        }

        image.loading = 'eager';
        try {
            await image.decode();
        } catch {
            throw new ImageNotLoadedError(source, image.alt);
        }
        if (image.naturalWidth === 0 || image.naturalHeight === 0) {
            throw new ImageWithoutSizeError(source);
        }

        const url = (await this.original(source)) ?? this.encode(image, source);
        this.embedded.set(source, url);

        return url;
    }

    private async original(source: string): Promise<string | null> {
        try {
            const response = await fetch(source);
            if (!response.ok) {
                return this.fallback(source, `HTTP ${response.status}`);
            }
            const blob = await response.blob();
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
