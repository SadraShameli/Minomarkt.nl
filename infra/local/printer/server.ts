import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import net from 'node:net';
import path from 'node:path';

import type { BunRequest } from 'bun';
import { z } from 'zod';

import { keptFolder } from '../kept.ts';
import { goTo } from '../page.ts';
import {
    Behaviour,
    Protocol,
    type Receipt,
    receiptSchema,
    showReceipts,
    showText,
} from './page.ts';

const HOST = '127.0.0.1';
const IPP_PATH = '/ipp/print';
const IPP_PORT = 6310;
const ESC_POS_PORT = 9110;
const SLOW_TIME = 8000;

const IppOperation = { PrintJob: 0x00_02, PrinterAttributes: 0x00_0b } as const;

const IppStatus = {
    Done: 0x00_00,
    BadRequest: 0x04_00,
    NotSupported: 0x05_01,
} as const;
type IppStatus = (typeof IppStatus)[keyof typeof IppStatus];

const IppTag = {
    Operation: 0x01,
    Job: 0x02,
    End: 0x03,
    Printer: 0x04,
    Integer: 0x21,
    Boolean: 0x22,
    Enum: 0x23,
    Charset: 0x47,
    Language: 0x48,
    Mime: 0x49,
} as const;

const FIRST_VALUE_TAG = 0x10;
const PRINTER_IDLE = 3;
const JOB_COMPLETED = 9;

interface IppRequest {
    readonly operation: number;
    readonly requestId: number;
    readonly jobName: string | null;
    readonly document: Buffer;
}

interface Settings {
    readonly port: number;
    readonly escPosPort: number;
    readonly folder: string;
}

interface PretendPrinter {
    readonly page: string;
    readonly ipp: string;
    readonly escPos: string;
    readonly stop: () => Promise<void>;
}

const behaviourForm = z.object({ behaviour: z.enum(Behaviour) });

function size(value: number): Buffer {
    const bytes = Buffer.alloc(2);
    bytes.writeUInt16BE(value);
    return bytes;
}

function integer(value: number): Buffer {
    const bytes = Buffer.alloc(4);
    bytes.writeInt32BE(value);
    return bytes;
}

function attribute(tag: number, name: string, value: Buffer | string): Buffer {
    const bytes = Buffer.from(value);
    return Buffer.concat([
        Buffer.from([tag]),
        size(Buffer.byteLength(name)),
        Buffer.from(name),
        size(bytes.length),
        bytes,
    ]);
}

function ippAnswer(
    requestId: number,
    status: IppStatus,
    attributes: readonly Buffer[] = [],
): Buffer {
    return Buffer.concat([
        Buffer.from([2, 0]),
        size(status),
        integer(requestId),
        Buffer.from([IppTag.Operation]),
        attribute(IppTag.Charset, 'attributes-charset', 'utf-8'),
        attribute(IppTag.Language, 'attributes-natural-language', 'nl'),
        ...attributes,
        Buffer.from([IppTag.End]),
    ]);
}

function readIpp(body: Buffer): IppRequest {
    let jobName: string | null = null;
    let offset = 8;
    let tag = body.readUInt8(offset++);
    while (tag !== IppTag.End) {
        if (tag >= FIRST_VALUE_TAG) {
            const nameEnd = offset + 2 + body.readUInt16BE(offset);
            const name = body.toString('utf8', offset + 2, nameEnd);
            const valueEnd = nameEnd + 2 + body.readUInt16BE(nameEnd);
            if (name === 'job-name') {
                jobName = body.toString('utf8', nameEnd + 2, valueEnd);
            }
            offset = valueEnd;
        }
        tag = body.readUInt8(offset++);
    }
    return {
        operation: body.readUInt16BE(2),
        requestId: body.readInt32BE(4),
        jobName,
        document: body.subarray(offset),
    };
}

function sendIpp(answer: Buffer): Response {
    return new Response(new Uint8Array(answer), {
        headers: { 'content-type': 'application/ipp' },
    });
}

export async function startPrinter(
    settings: Settings,
): Promise<PretendPrinter> {
    const list = path.join(settings.folder, 'receipts.json');
    const receipts: Receipt[] = existsSync(list)
        ? z.array(receiptSchema).parse(JSON.parse(readFileSync(list, 'utf8')))
        : [];
    let behaviour: Behaviour = Behaviour.Printed;

    function fileOf({ id, protocol }: Receipt): string {
        const ending = protocol === Protocol.Ipp ? 'pdf' : 'bin';
        return path.join(settings.folder, `${id}.${ending}`);
    }

    function keep(
        protocol: Protocol,
        job: string | null,
        document: Buffer,
        outcome: Behaviour,
    ): Receipt {
        const receipt = {
            id: (receipts.at(-1)?.id ?? 0) + 1,
            at: new Date().toISOString(),
            protocol,
            job,
            behaviour: outcome,
            bytes: document.length,
        };
        writeFileSync(fileOf(receipt), document);
        receipts.push(receipt);
        writeFileSync(list, JSON.stringify(receipts));
        console.log(
            `Bon ${receipt.id} ontvangen: ${job ?? protocol}, ${outcome}`,
        );
        return receipt;
    }

    async function printJob(
        request: Request,
        job: IppRequest,
    ): Promise<Response> {
        const receipt = keep(
            Protocol.Ipp,
            job.jobName,
            job.document,
            behaviour,
        );
        const answer = ippAnswer(job.requestId, IppStatus.Done, [
            Buffer.from([IppTag.Job]),
            attribute(IppTag.Integer, 'job-id', integer(receipt.id)),
            attribute(IppTag.Enum, 'job-state', integer(JOB_COMPLETED)),
        ]);
        switch (receipt.behaviour) {
            case Behaviour.Printed: {
                return sendIpp(answer);
            }
            case Behaviour.Slow: {
                await Bun.sleep(SLOW_TIME);
                return sendIpp(answer);
            }
            case Behaviour.Silent: {
                await new Promise((resolve) => {
                    request.signal.addEventListener('abort', resolve);
                });
                return sendIpp(answer);
            }
            case Behaviour.Halfway: {
                return sendIpp(answer.subarray(0, answer.length / 2));
            }
        }
    }

    async function answerIpp(request: Request): Promise<Response> {
        const body = Buffer.from(await request.arrayBuffer());
        let job: IppRequest;
        try {
            job = readIpp(body);
        } catch {
            return sendIpp(ippAnswer(0, IppStatus.BadRequest));
        }
        switch (job.operation) {
            case IppOperation.PrintJob: {
                return printJob(request, job);
            }
            case IppOperation.PrinterAttributes: {
                return sendIpp(
                    ippAnswer(job.requestId, IppStatus.Done, [
                        Buffer.from([IppTag.Printer]),
                        attribute(
                            IppTag.Mime,
                            'document-format-supported',
                            'application/pdf',
                        ),
                        attribute(
                            IppTag.Enum,
                            'printer-state',
                            integer(PRINTER_IDLE),
                        ),
                        attribute(
                            IppTag.Boolean,
                            'printer-is-accepting-jobs',
                            Buffer.from([1]),
                        ),
                    ]),
                );
            }
            default: {
                return sendIpp(
                    ippAnswer(job.requestId, IppStatus.NotSupported),
                );
            }
        }
    }

    const escPosServer = net.createServer({ allowHalfOpen: true }, (socket) => {
        const parts: Buffer[] = [];
        const outcome = behaviour;
        function keepParts(): void {
            if (parts.length > 0) {
                const document = Buffer.concat(parts.splice(0));
                keep(Protocol.EscPos, null, document, outcome);
            }
        }
        socket.on('data', (part: Buffer) => {
            parts.push(part);
            if (outcome === Behaviour.Halfway) {
                socket.resetAndDestroy();
            }
        });
        socket.on('end', () => {
            const isCheck = parts.length === 0;
            keepParts();
            if (isCheck || outcome === Behaviour.Printed) {
                socket.end();
            } else if (outcome === Behaviour.Slow) {
                setTimeout(() => socket.end(), SLOW_TIME);
            }
        });
        socket.on('error', (error) => {
            console.error(`Verbinding verbroken: ${error.message}`);
        });
        socket.on('close', keepParts);
    });
    await new Promise<void>((resolve, reject) => {
        escPosServer.once('error', reject);
        escPosServer.listen(settings.escPosPort, HOST, resolve);
    });
    const { port: escPosPort } = escPosServer.address() as AddressInfo;

    const server = Bun.serve({
        hostname: HOST,
        port: settings.port,
        idleTimeout: 0,
        routes: {
            [IPP_PATH]: { POST: answerIpp },
            '/': {
                GET: (): Response =>
                    showReceipts(receipts, behaviour, [ipp, escPos]),
                POST: async (request: Request) => {
                    const form = behaviourForm.safeParse(
                        Object.fromEntries(
                            new URLSearchParams(await request.text()),
                        ),
                    );
                    if (!form.success) {
                        return new Response('Onbekende keuze', { status: 422 });
                    }
                    behaviour = form.data.behaviour;
                    return goTo('/');
                },
            },
            '/receipts/:id': {
                GET: (request: BunRequest<'/receipts/:id'>) => {
                    const receipt = receipts.find(
                        (entry) => String(entry.id) === request.params.id,
                    );
                    if (!receipt) {
                        return new Response('Deze bon is er niet', {
                            status: 404,
                        });
                    }
                    const file = fileOf(receipt);
                    return receipt.protocol === Protocol.Ipp
                        ? new Response(Bun.file(file))
                        : showText(receipt, readFileSync(file));
                },
            },
        },
    });
    const ipp = `ipp://${HOST}:${server.port}${IPP_PATH}`;
    const escPos = `tcp://${HOST}:${escPosPort}`;

    return {
        page: `http://localhost:${server.port}`,
        ipp,
        escPos,
        stop: async () => {
            escPosServer.close();
            await server.stop(true);
        },
    };
}

async function choosePort(wanted: number): Promise<number> {
    const probe = net.createServer();
    return new Promise((resolve) => {
        probe.once('error', () => resolve(0));
        probe.listen(wanted, HOST, () => probe.close(() => resolve(wanted)));
    });
}

if (import.meta.main) {
    const printer = await startPrinter({
        port: await choosePort(IPP_PORT),
        escPosPort: await choosePort(ESC_POS_PORT),
        folder: keptFolder('printer'),
    });
    console.log(`Nep-printer: ${printer.page}`);
    console.log(`IPP: ${printer.ipp}`);
    console.log(`ESC/POS: ${printer.escPos}`);
}
