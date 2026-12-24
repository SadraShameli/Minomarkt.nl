const SIGNATURE_LENGTH = 8;
const HEADER_LENGTH = 8;
const CHECKSUM_LENGTH = 4;
const TYPE_LENGTH = 4;
const DATA_TYPE = 'IDAT';

export async function pngImageData(png: Blob): Promise<Blob> {
    const parts: Blob[] = [];
    let offset = SIGNATURE_LENGTH;
    while (offset < png.size) {
        const start = offset + HEADER_LENGTH;
        const header = await png.slice(offset, start).arrayBuffer();
        const end = start + new DataView(header).getUint32(0);
        const type = new TextDecoder().decode(
            new Uint8Array(header, HEADER_LENGTH - TYPE_LENGTH),
        );
        if (type === DATA_TYPE) {
            parts.push(png.slice(start, end));
        }
        offset = end + CHECKSUM_LENGTH;
    }

    return new Blob(parts);
}
