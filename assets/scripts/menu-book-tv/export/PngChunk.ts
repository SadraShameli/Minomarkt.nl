import { Crc32 } from './Crc32';

export class PngChunk {
    private static readonly overhead = 12;

    private static readonly typeOffset = 4;

    private static readonly dataOffset = 8;

    static encode(name: string, data: Uint8Array): Uint8Array<ArrayBuffer> {
        const type = new TextEncoder().encode(name);
        const bytes = new Uint8Array(PngChunk.overhead + data.length);
        const view = new DataView(bytes.buffer);
        view.setUint32(0, data.length);
        bytes.set(type, PngChunk.typeOffset);
        bytes.set(data, PngChunk.dataOffset);
        view.setUint32(PngChunk.dataOffset + data.length, Crc32.of(type, data));

        return bytes;
    }
}
