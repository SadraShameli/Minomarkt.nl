import { mkdtempSync, rmSync } from 'node:fs';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { Behaviour } from '../../../../infra/local/printer/page.ts';
import { startPrinter } from '../../../../infra/local/printer/server.ts';

const PRINT_JOB = 0x02;
const PRINTER_ATTRIBUTES = 0x0b;
const END = 0x03;
const JOB_NAME = 'Mino 0b8f0000-0000-4000-8000-000000000001 poging 1';
const DOCUMENT = '%PDF-1.4 invented';

let folder: string;
let printer: Awaited<ReturnType<typeof startPrinter>>;

function start() {
    return startPrinter({ port: 0, escPosPort: 0, folder });
}

function setBehaviour(behaviour: Behaviour) {
    return fetch(printer.page, {
        method: 'POST',
        body: new URLSearchParams({ behaviour }),
        redirect: 'manual',
    });
}

async function sendIpp(operation: number): Promise<Buffer> {
    const body = Buffer.concat([
        Buffer.from([2, 0, 0, operation, 0, 0, 0, 7, 0x01, 0x42, 0, 8]),
        Buffer.from('job-name'),
        Buffer.from([0, JOB_NAME.length]),
        Buffer.from(JOB_NAME),
        Buffer.from([END]),
        Buffer.from(DOCUMENT),
    ]);
    const answer = await fetch(printer.ipp.replace('ipp:', 'http:'), {
        method: 'POST',
        body: new Uint8Array(body),
    });
    return Buffer.from(await answer.arrayBuffer());
}

function sendEscPos(bytes: Buffer): Promise<string> {
    const { hostname, port } = new URL(printer.escPos);
    return new Promise((resolve) => {
        const socket = net.connect(Number(port), hostname, () =>
            socket.end(bytes),
        );
        socket.on('error', () => resolve('error'));
        socket.on('close', () => resolve('closed'));
    });
}

async function show(path = '/'): Promise<string> {
    return (await fetch(`${printer.page}${path}`)).text();
}

beforeEach(async () => {
    folder = mkdtempSync(join(tmpdir(), 'pretend-printer-'));
    printer = await start();
});

afterEach(async () => {
    await printer.stop();
    rmSync(folder, { recursive: true });
});

it('says that it takes PDF and is ready', async () => {
    const answer = await sendIpp(PRINTER_ATTRIBUTES);

    expect(answer.readUInt16BE(2)).toBe(0);
    expect(answer.readUInt32BE(4)).toBe(7);
    expect(answer.includes('application/pdf')).toBe(true);
    expect(await show()).not.toContain(JOB_NAME);
});

it('keeps a receipt with the name of its job, also after a restart', async () => {
    const answer = await sendIpp(PRINT_JOB);
    expect(answer.includes('job-id')).toBe(true);
    expect(answer.at(-1)).toBe(END);

    await printer.stop();
    printer = await start();
    expect(await show()).toContain(JOB_NAME);
    expect(await show('/receipts/1')).toBe(DOCUMENT);
});

it('breaks its answer off when it stops halfway', async () => {
    await setBehaviour(Behaviour.Halfway);

    expect((await sendIpp(PRINT_JOB)).at(-1)).not.toBe(END);
    expect(await sendEscPos(Buffer.from('bon'))).toBe('error');
});

it('gives no answer when it is silent, and keeps the receipt', async () => {
    await setBehaviour(Behaviour.Silent);
    const answer = await Promise.race([sendIpp(PRINT_JOB), Bun.sleep(500)]);

    expect(answer).toBeUndefined();
    expect(await show('/receipts/1')).toBe(DOCUMENT);
});

it('shows an ESC/POS receipt as text and ignores a check', async () => {
    const text = Buffer.from([0x1b, 0x40, 0x1b, 0x74, 0x13, 0xd5, 0x31]);
    const cut = Buffer.from([0x1d, 0x56, 0x00]);

    expect(await sendEscPos(Buffer.alloc(0))).toBe('closed');
    expect(await sendEscPos(Buffer.concat([text, cut]))).toBe('closed');
    expect(await show('/receipts/1')).toContain(
        '<pre>€1--- afgesneden ---</pre>',
    );
    expect(await show('/receipts/2')).toBe('Deze bon is er niet');
});
