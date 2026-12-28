import type { Page } from '@playwright/test';

interface PhotoColours {
    readonly bottom: string;
    readonly top: string;
}

interface PhotoSize {
    readonly height: number;
    readonly width: number;
}

export interface SeenPhoto extends PhotoColours, PhotoSize {}

export const CAMERA = 'Proefcamera';

const MEBIBYTE = 1024 * 1024;
const START_OF_JPEG = 2;
const TURNED_RIGHT = 6;

const EXIF_MARK = Buffer.from([0xff, 0xe1]);
const EXIF_NAME = Buffer.from('Exif\0\0', 'latin1');
const ENTRY_BYTES = 12;
const HEADER_BYTES = 8;
const Tag = {
    Gps: 0x88_25,
    Latitude: 1,
    Make: 0x01_0f,
    Turned: 0x01_12,
} as const;
const Kind = { Long: 4, Short: 3, Text: 2 } as const;

function entry(tag: number, kind: number, count: number, value: Buffer) {
    const bytes = Buffer.alloc(ENTRY_BYTES);
    bytes.writeUInt16LE(tag, 0);
    bytes.writeUInt16LE(kind, 2);
    bytes.writeUInt32LE(count, 4);
    value.copy(bytes, 8);
    return bytes;
}

function long(value: number): Buffer {
    const bytes = Buffer.alloc(4);
    bytes.writeUInt32LE(value);
    return bytes;
}

function list(entries: readonly Buffer[]): Buffer {
    const count = Buffer.alloc(2);
    count.writeUInt16LE(entries.length);
    return Buffer.concat([count, ...entries, long(0)]);
}

function hiddenData(): Buffer {
    const make = Buffer.from(`${CAMERA}\0`, 'latin1');
    const listBytes = 2 + 3 * ENTRY_BYTES + 4;
    const makeAt = HEADER_BYTES + listBytes;
    const placeAt = makeAt + make.length;
    const main = list([
        entry(Tag.Make, Kind.Text, make.length, long(makeAt)),
        entry(Tag.Turned, Kind.Short, 1, Buffer.from([TURNED_RIGHT, 0])),
        entry(Tag.Gps, Kind.Long, 1, long(placeAt)),
    ]);
    const place = list([
        entry(Tag.Latitude, Kind.Text, 2, Buffer.from('N\0', 'latin1')),
    ]);
    const header = Buffer.concat([
        Buffer.from('II*\0', 'latin1'),
        long(HEADER_BYTES),
    ]);
    const body = Buffer.concat([EXIF_NAME, header, main, make, place]);
    const size = Buffer.alloc(2);
    size.writeUInt16BE(body.length + 2);
    return Buffer.concat([EXIF_MARK, size, body]);
}

export async function drawPhoto(
    page: Page,
    { height, width }: PhotoSize,
    { bottom, top }: PhotoColours,
): Promise<Buffer> {
    const address = await page.evaluate(
        ([wide, high, above, below]) => {
            const canvas = document.createElement('canvas');
            canvas.width = wide;
            canvas.height = high;
            const pen = canvas.getContext('2d');
            if (pen === null) {
                throw new Error('This browser cannot draw.');
            }
            pen.fillStyle = above;
            pen.fillRect(0, 0, wide, high / 2);
            pen.fillStyle = below;
            pen.fillRect(0, high / 2, wide, high / 2);
            return canvas.toDataURL('image/jpeg', 0.9);
        },
        [width, height, top, bottom] as const,
    );
    return Buffer.from(address.slice(address.indexOf(',') + 1), 'base64');
}

export function likeFromPhone(photo: Buffer): Buffer {
    return Buffer.concat([
        photo.subarray(0, START_OF_JPEG),
        hiddenData(),
        photo.subarray(START_OF_JPEG),
    ]);
}

export function madeAsLargeAs(photo: Buffer, mebibytes: number): Buffer {
    return Buffer.concat([
        photo,
        Buffer.alloc(mebibytes * MEBIBYTE - photo.length),
    ]);
}

export function seePhoto(page: Page, address: string): Promise<SeenPhoto> {
    return page.evaluate(async (from) => {
        const photo = new Image();
        photo.src = from;
        await photo.decode();
        const canvas = document.createElement('canvas');
        canvas.width = photo.naturalWidth;
        canvas.height = photo.naturalHeight;
        const pen = canvas.getContext('2d');
        if (pen === null) {
            throw new Error('This browser cannot draw.');
        }
        pen.drawImage(photo, 0, 0);
        const strongest = (y: number) => {
            const middle = Math.floor(canvas.width / 2);
            const [first = 0, second = 0, third = 0] = pen.getImageData(
                middle,
                y,
                1,
                1,
            ).data;
            return second > first && second > third
                ? 'green'
                : third > first
                  ? 'blue'
                  : 'other';
        };
        return {
            bottom: strongest(canvas.height - 2),
            height: canvas.height,
            top: strongest(1),
            width: canvas.width,
        };
    }, address);
}
