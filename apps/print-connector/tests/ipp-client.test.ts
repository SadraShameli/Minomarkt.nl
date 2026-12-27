import { afterEach, describe, expect, it, vi } from 'vitest';

import { IppClient } from '../src/ipp-client.ts';

const Tag = { End: 0x03, Enum: 0x23, Integer: 0x21, Mime: 0x49, Printer: 0x04 };
const CHARSET = new TextDecoder().encoding;
const PDF = Buffer.from('%PDF');

function attribute(tag: number, name: string, value: Buffer): Buffer {
    const sizeOf = (length: number): Buffer => {
        const size = Buffer.alloc(2);
        size.writeUInt16BE(length);
        return size;
    };
    return Buffer.concat([
        Buffer.from([tag]),
        sizeOf(name.length),
        Buffer.from(name),
        sizeOf(value.length),
        value,
    ]);
}

function numberOf(value: number): Buffer {
    const bytes = Buffer.alloc(4);
    bytes.writeInt32BE(value);
    return bytes;
}

function answerWith(status: number, ...attributes: Buffer[]) {
    const send = vi.fn(async (_: URL, { body }: { readonly body: Buffer }) => {
        const head = Buffer.alloc(8);
        head.writeUInt8(2, 0);
        head.writeUInt16BE(status, 2);
        body.copy(head, 4, 4, 8);
        return new Response(
            Buffer.concat([
                head,
                Buffer.from([Tag.Printer]),
                ...attributes,
                Buffer.from([Tag.End]),
            ]),
        );
    });
    vi.stubGlobal('fetch', send);
    return send;
}

function client(address = 'ipp://printer.example.test/ipp/print'): IppClient {
    return new IppClient(new URL(address));
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('a printer with IPP', () => {
    it('is ready when it takes PDF and stands on', async () => {
        const send = answerWith(
            0,
            attribute(
                Tag.Mime,
                'document-format-supported',
                Buffer.from('image/urf'),
            ),
            attribute(Tag.Mime, '', Buffer.from('application/pdf')),
            attribute(Tag.Enum, 'printer-state', numberOf(3)),
        );
        await client().requireReady();
        expect(send.mock.calls[0]?.[0].href).toBe(
            'http://printer.example.test:631/ipp/print',
        );
        expect(send.mock.calls[0]?.[1].body.includes(CHARSET)).toBe(true);
    });

    it('is refused when it takes no PDF', async () => {
        answerWith(0, attribute(Tag.Enum, 'printer-state', numberOf(3)));
        await expect(client().requireReady()).rejects.toMatchObject({
            isUncertain: false,
        });
    });

    it('gives the number of the print', async () => {
        answerWith(0, attribute(Tag.Integer, 'job-id', numberOf(42)));
        await expect(client().submit(PDF, 'Bon')).resolves.toBe('42');
    });

    it('leaves it uncertain when no number comes back', async () => {
        answerWith(0);
        await expect(client().submit(PDF, 'Bon')).rejects.toMatchObject({
            isUncertain: true,
        });
    });

    it('leaves it uncertain when the connection breaks', async () => {
        vi.stubGlobal('fetch', () => Promise.reject(new Error('gone')));
        await expect(client().submit(PDF, 'Bon')).rejects.toMatchObject({
            isUncertain: true,
        });
    });
});
