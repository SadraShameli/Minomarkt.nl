import { ImageMime } from './ImageMime';
import { PngChunk } from './PngChunk';

type Bytes = Uint8Array<ArrayBuffer>;

const SIGNATURE: Bytes = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
const HEADER_LENGTH = 13;
const HEIGHT_OFFSET = 4;
const BIT_DEPTH_OFFSET = 8;
const COLOR_TYPE_OFFSET = 9;
const BIT_DEPTH = 8;
const COLOR_TYPE_RGB = 2;
const CHANNELS = 3;
const FILTER_SUB = 1;
const RGBA_CHANNELS = 4;

export class PngStream {
    private readonly parts: Bytes[] = [SIGNATURE];

    private readonly writer: WritableStreamDefaultWriter<BufferSource>;

    private readonly collected: Promise<void>;

    static get supported(): boolean {
        return typeof CompressionStream !== 'undefined';
    }

    constructor(
        private readonly width: number,
        height: number,
    ) {
        const header = new Uint8Array(HEADER_LENGTH);
        const view = new DataView(header.buffer);
        view.setUint32(0, width);
        view.setUint32(HEIGHT_OFFSET, height);
        header[BIT_DEPTH_OFFSET] = BIT_DEPTH;
        header[COLOR_TYPE_OFFSET] = COLOR_TYPE_RGB;
        this.parts.push(PngChunk.encode('IHDR', header));

        const deflate = new CompressionStream('deflate');
        this.writer = deflate.writable.getWriter();
        this.collected = this.collect(deflate.readable.getReader());
    }

    async addRows(pixels: Uint8ClampedArray, rows: number): Promise<void> {
        const stride = this.width * CHANNELS;
        const raw = new Uint8Array(rows * (stride + 1));
        for (let row = 0; row < rows; row++) {
            const target = row * (stride + 1);
            const source = row * this.width * RGBA_CHANNELS;
            raw[target] = FILTER_SUB;
            for (let x = 0; x < this.width; x++) {
                for (let channel = 0; channel < CHANNELS; channel++) {
                    const current =
                        pixels[source + x * RGBA_CHANNELS + channel] ?? 0;
                    const left =
                        x > 0
                            ? (pixels[
                                  source + (x - 1) * RGBA_CHANNELS + channel
                              ] ?? 0)
                            : 0;
                    raw[target + 1 + x * CHANNELS + channel] =
                        (current - left) & 0xff;
                }
            }
        }
        await this.writer.write(raw);
    }

    async finish(): Promise<Blob> {
        await this.writer.close();
        await this.collected;
        this.parts.push(PngChunk.encode('IEND', new Uint8Array(0)));

        return new Blob(this.parts, { type: ImageMime.Png });
    }

    private async collect(
        reader: ReadableStreamDefaultReader<Uint8Array>,
    ): Promise<void> {
        for (;;) {
            const { done, value } = await reader.read();
            if (done) {
                return;
            }
            this.parts.push(PngChunk.encode('IDAT', value));
        }
    }
}
