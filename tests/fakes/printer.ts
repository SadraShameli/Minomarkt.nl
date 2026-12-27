import type { AddressInfo } from 'node:net';
import net from 'node:net';

import iconv from 'iconv-lite';

export const Behaviour = {
    Printed: 'printed',
    Halfway: 'halfway',
} as const;
export type Behaviour = (typeof Behaviour)[keyof typeof Behaviour];

const HOST = '127.0.0.1';
const IPP_PATH = '/ipp/print';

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
    readonly document: Buffer;
}

export interface PretendPrinter {
    readonly behave: (behaviour: Behaviour) => void;
    readonly escPos: string;
    readonly ipp: string;
    readonly receipts: readonly string[];
    readonly stop: () => Promise<void>;
}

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
    let offset = 8;
    let tag = body.readUInt8(offset++);
    while (tag !== IppTag.End) {
        if (tag >= FIRST_VALUE_TAG) {
            const nameEnd = offset + 2 + body.readUInt16BE(offset);
            offset = nameEnd + 2 + body.readUInt16BE(nameEnd);
        }
        tag = body.readUInt8(offset++);
    }
    return {
        operation: body.readUInt16BE(2),
        requestId: body.readInt32BE(4),
        document: body.subarray(offset),
    };
}

function sendIpp(answer: Buffer): Response {
    return new Response(new Uint8Array(answer), {
        headers: { 'content-type': 'application/ipp' },
    });
}

function readEscPos(bytes: Buffer): string {
    return iconv
        .decode(bytes, 'cp858')
        .replaceAll('\x1B@', '')
        .replaceAll(/\x1Bt[\s\S]/g, '')
        .replaceAll(/\x1DV[\s\S]/g, '');
}

export async function startPrinter(): Promise<PretendPrinter> {
    const receipts: string[] = [];
    let behaviour: Behaviour = Behaviour.Printed;

    function printJob(job: IppRequest): Response {
        receipts.push(job.document.toString('latin1'));
        const answer = ippAnswer(job.requestId, IppStatus.Done, [
            Buffer.from([IppTag.Job]),
            attribute(IppTag.Integer, 'job-id', integer(receipts.length)),
            attribute(IppTag.Enum, 'job-state', integer(JOB_COMPLETED)),
        ]);
        return sendIpp(
            behaviour === Behaviour.Halfway
                ? answer.subarray(0, answer.length / 2)
                : answer,
        );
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
                return printJob(job);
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
                receipts.push(readEscPos(document));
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
            }
        });
        socket.on('error', () => socket.destroy());
        socket.on('close', keepParts);
    });
    await new Promise<void>((resolve, reject) => {
        escPosServer.once('error', reject);
        escPosServer.listen(0, HOST, resolve);
    });
    const { port: escPosPort } = escPosServer.address() as AddressInfo;

    const server = Bun.serve({
        hostname: HOST,
        port: 0,
        routes: { [IPP_PATH]: { POST: answerIpp } },
    });

    return {
        behave: (wanted) => {
            behaviour = wanted;
        },
        escPos: `tcp://${HOST}:${escPosPort}`,
        ipp: `ipp://${HOST}:${server.port}${IPP_PATH}`,
        receipts,
        stop: async () => {
            escPosServer.close();
            await server.stop(true);
        },
    };
}
