import { ImageMime } from './ImageMime';
import { PngChunk } from './PngChunk';
import { releaseBytes } from './releaseBytes';

type Bytes = Uint8Array<ArrayBuffer>;

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
const HEADER_LENGTH = 13;
const HEIGHT_OFFSET = 4;
const BIT_DEPTH_OFFSET = 8;
const COLOR_TYPE_OFFSET = 9;
const BIT_DEPTH = 8;
const COLOR_TYPE_RGB = 2;
const CHANNELS = 3;
const FILTER_SUB = 1;
const RGBA_CHANNELS = 4;

function headerOf(width: number, height: number): Bytes {
    const header = new Uint8Array(HEADER_LENGTH);
    const view = new DataView(header.buffer);
    view.setUint32(0, width);
    view.setUint32(HEIGHT_OFFSET, height);
    header[BIT_DEPTH_OFFSET] = BIT_DEPTH;
    header[COLOR_TYPE_OFFSET] = COLOR_TYPE_RGB;

    return header;
}

export class PngStream {
    private readonly writer: WritableStreamDefaultWriter<BufferSource>;

    private readonly file: Promise<Blob>;

    private rows: Bytes = new Uint8Array(0);

    static get supported(): boolean {
        return typeof CompressionStream !== 'undefined';
    }

    constructor(
        private readonly width: number,
        height: number,
    ) {
        const deflate = new CompressionStream('deflate');
        const chunks = new TransformStream<Bytes, Bytes>({
            flush: (file) =>
                file.enqueue(PngChunk.encode('IEND', new Uint8Array(0))),
            start: (file) => {
                file.enqueue(Uint8Array.from(SIGNATURE));
                file.enqueue(PngChunk.encode('IHDR', headerOf(width, height)));
            },
            transform: (data, file) => {
                file.enqueue(PngChunk.encode('IDAT', data));
                releaseBytes(data);
            },
        });
        this.writer = deflate.writable.getWriter();
        this.file = new Response(deflate.readable.pipeThrough(chunks), {
            headers: { 'Content-Type': ImageMime.Png },
        }).blob();
    }

    async addRows(pixels: Uint8ClampedArray, rows: number): Promise<void> {
        const stride = this.width * CHANNELS;
        const length = rows * (stride + 1);
        if (this.rows.length < length) {
            this.rows = new Uint8Array(length);
        }
        const raw = this.rows.subarray(0, length);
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
        releaseBytes(this.rows);

        return this.file;
    }

    async cancel(): Promise<void> {
        await Promise.allSettled([this.writer.abort(), this.file]);
        releaseBytes(this.rows);
    }
}
