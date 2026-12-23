import { Crc32 } from './Crc32';

type Bytes = Uint8Array<ArrayBuffer>;

const LOCAL_HEADER = 0x04034b50;
const CENTRAL_HEADER = 0x02014b50;
const END_HEADER = 0x06054b50;
const LOCAL_LENGTH = 30;
const CENTRAL_LENGTH = 46;
const END_LENGTH = 22;
const VERSION = 20;
const UTF8_NAMES = 0x0800;
const FIRST_YEAR = 1980;
const ZIP_MIME = 'application/zip';

interface ZipEntry {
    readonly name: Bytes;
    readonly crc: number;
    readonly size: number;
    readonly offset: number;
}

class HeaderWriter {
    readonly bytes: Bytes;

    private readonly view: DataView;

    private position = 0;

    constructor(length: number) {
        this.bytes = new Uint8Array(length);
        this.view = new DataView(this.bytes.buffer);
    }

    short(...values: readonly number[]): this {
        for (const value of values) {
            this.view.setUint16(this.position, value, true);
            this.position += Uint16Array.BYTES_PER_ELEMENT;
        }

        return this;
    }

    long(...values: readonly number[]): this {
        for (const value of values) {
            this.view.setUint32(this.position, value, true);
            this.position += Uint32Array.BYTES_PER_ELEMENT;
        }

        return this;
    }
}

export class ZipFile {
    private readonly parts: BlobPart[] = [];

    private readonly entries: ZipEntry[] = [];

    private readonly time: number;

    private readonly date: number;

    private length = 0;

    constructor(now: Date = new Date()) {
        this.time =
            (now.getHours() << 11) |
            (now.getMinutes() << 5) |
            (now.getSeconds() >> 1);
        this.date =
            ((now.getFullYear() - FIRST_YEAR) << 9) |
            ((now.getMonth() + 1) << 5) |
            now.getDate();
    }

    async add(filename: string, file: Blob): Promise<void> {
        const data = new Uint8Array(await file.arrayBuffer());
        const entry: ZipEntry = {
            crc: Crc32.of(data),
            name: new TextEncoder().encode(filename),
            offset: this.length,
            size: data.length,
        };
        const header = this.describe(
            new HeaderWriter(LOCAL_LENGTH).long(LOCAL_HEADER).short(VERSION),
            entry,
        );
        this.entries.push(entry);
        this.write(header.bytes, entry.name, data);
    }

    finish(): Blob {
        const start = this.length;
        for (const entry of this.entries) {
            const header = this.describe(
                new HeaderWriter(CENTRAL_LENGTH)
                    .long(CENTRAL_HEADER)
                    .short(VERSION, VERSION),
                entry,
            )
                .short(0, 0, 0)
                .long(0, entry.offset);
            this.write(header.bytes, entry.name);
        }
        const count = this.entries.length;
        this.write(
            new HeaderWriter(END_LENGTH)
                .long(END_HEADER)
                .short(0, 0, count, count)
                .long(this.length - start, start).bytes,
        );

        return new Blob(this.parts, { type: ZIP_MIME });
    }

    private describe(header: HeaderWriter, entry: ZipEntry): HeaderWriter {
        return header
            .short(UTF8_NAMES, 0, this.time, this.date)
            .long(entry.crc, entry.size, entry.size)
            .short(entry.name.length, 0);
    }

    private write(...parts: readonly Bytes[]): void {
        for (const part of parts) {
            this.parts.push(part);
            this.length += part.length;
        }
    }
}
