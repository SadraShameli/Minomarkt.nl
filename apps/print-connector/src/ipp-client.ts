import { randomInt } from 'node:crypto';

import { PrinterScheme } from './connector-config.ts';
import { ConnectorError } from './connector-error.ts';

const TIMEOUT_MS = 30_000;
const DEFAULT_PORT = '631';
const STOPPED = 5;
const ERROR_STATUS = 0x01_00;
const LARGEST_NUMBER = 0x7f_ff_ff_ff;
const CHARSET = new TextDecoder().encoding;

const IppOperation = { PrintJob: 0x00_02, PrinterAttributes: 0x00_0b } as const;
const IppTag = {
    Operation: 0x01,
    End: 0x03,
    Integer: 0x21,
    Enum: 0x23,
    Boolean: 0x22,
    Uri: 0x45,
    Charset: 0x47,
    Language: 0x48,
    Mime: 0x49,
    Name: 0x42,
} as const;
interface IppValue {
    name: string;
    tag: number;
    value: string | number | boolean;
}
interface IppResponse {
    status: number;
    values: IppValue[];
}

export class IppClient {
    private readonly endpoint: URL;

    public constructor(private readonly printer: URL) {
        this.endpoint = new URL(
            printer.href.replace(
                /^ipps?:/,
                printer.protocol === PrinterScheme.SecureIpp
                    ? 'https:'
                    : 'http:',
            ),
        );
        if (!this.endpoint.port) {
            this.endpoint.port = DEFAULT_PORT;
        }
    }

    public async requireReady(): Promise<void> {
        const response = await this.request(IppOperation.PrinterAttributes, []);
        this.requireSuccess(response);
        const formats = response.values.filter(
            (value) => value.name === 'document-format-supported',
        );
        const state = response.values.find(
            (value) => value.name === 'printer-state',
        )?.value;
        const accepting = response.values.find(
            (value) => value.name === 'printer-is-accepting-jobs',
        )?.value;
        if (!formats.some((value) => value.value === 'application/pdf')) {
            throw new ConnectorError('Deze IPP-printer ondersteunt geen PDF.');
        }
        if (state === STOPPED || accepting === false) {
            throw new ConnectorError('De printer accepteert geen opdrachten.');
        }
    }

    public async submit(pdf: Buffer, name: string): Promise<string> {
        const response = await this.request(
            IppOperation.PrintJob,
            [
                { name: 'job-name', tag: IppTag.Name, value: name },
                {
                    name: 'document-format',
                    tag: IppTag.Mime,
                    value: 'application/pdf',
                },
            ],
            pdf,
        );
        this.requireSuccess(response);
        const id = response.values.find(
            (value) => value.name === 'job-id',
        )?.value;
        if (typeof id !== 'number' || id <= 0) {
            throw new ConnectorError(
                'De printer bevestigde geen taaknummer. Controleer de printer.',
                true,
            );
        }
        return String(id);
    }

    private requireSuccess(response: IppResponse): void {
        if (response.status >= ERROR_STATUS) {
            throw new ConnectorError(
                `De IPP-printer heeft de opdracht geweigerd (${response.status}).`,
            );
        }
    }

    private async request(
        operation: number,
        attributes: IppValue[],
        document?: Buffer,
    ): Promise<IppResponse> {
        const header = Buffer.alloc(8);
        header.writeUInt8(2, 0);
        header.writeUInt8(0, 1);
        header.writeUInt16BE(operation, 2);
        header.writeUInt32BE(randomInt(1, LARGEST_NUMBER), 4);
        const values: IppValue[] = [
            { name: 'attributes-charset', tag: IppTag.Charset, value: CHARSET },
            {
                name: 'attributes-natural-language',
                tag: IppTag.Language,
                value: 'nl',
            },
            { name: 'printer-uri', tag: IppTag.Uri, value: this.printer.href },
            {
                name: 'requesting-user-name',
                tag: IppTag.Name,
                value: 'mino-print-connector',
            },
            ...attributes,
        ];
        const body = Buffer.concat([
            header,
            Buffer.from([IppTag.Operation]),
            ...values.map((value) => this.attribute(value)),
            Buffer.from([IppTag.End]),
            ...(document ? [document] : []),
        ]);
        let response: Response;
        try {
            response = await fetch(this.endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/ipp' },
                body,
                redirect: 'error',
                signal: AbortSignal.timeout(TIMEOUT_MS),
            });
        } catch {
            throw new ConnectorError(
                'Geen bevestiging van de IPP-printer ontvangen.',
                document !== undefined,
            );
        }
        if (!response.ok) {
            throw new ConnectorError(
                `De printer gaf HTTP ${response.status}.`,
                document !== undefined,
            );
        }
        try {
            return this.decode(
                Buffer.from(await response.arrayBuffer()),
                header.readUInt32BE(4),
            );
        } catch {
            throw new ConnectorError(
                'Het printerantwoord is onvolledig. Controleer de printer.',
                document !== undefined,
            );
        }
    }

    private attribute(attribute: IppValue): Buffer {
        const name = Buffer.from(attribute.name);
        const value = Buffer.from(String(attribute.value));
        const header = Buffer.alloc(3);
        header[0] = attribute.tag;
        header.writeUInt16BE(name.length, 1);
        const size = Buffer.alloc(2);
        size.writeUInt16BE(value.length);
        return Buffer.concat([header, name, size, value]);
    }

    private decode(buffer: Buffer, requestId: number): IppResponse {
        if (
            buffer.length < 9 ||
            ![1, 2].includes(buffer.readUInt8(0)) ||
            buffer.readUInt32BE(4) !== requestId
        )
            throw new ConnectorError('Ongeldig IPP-antwoord.');
        let offset = 8;
        let previousName = '';
        const values: IppValue[] = [];
        while (offset < buffer.length) {
            const tag = buffer.readUInt8(offset++);
            if (tag === IppTag.End)
                return { status: buffer.readUInt16BE(2), values };
            if (tag < 0x10) {
                previousName = '';
                continue;
            }
            const nameLength = buffer.readUInt16BE(offset);
            offset += 2;
            const name =
                nameLength > 0
                    ? buffer.toString('utf8', offset, offset + nameLength)
                    : previousName;
            offset += nameLength;
            const length = buffer.readUInt16BE(offset);
            offset += 2;
            if (offset + length > buffer.length) {
                throw new ConnectorError('Afgebroken IPP-antwoord.');
            }
            const value =
                (tag === IppTag.Integer || tag === IppTag.Enum) && length === 4
                    ? buffer.readInt32BE(offset)
                    : tag === IppTag.Boolean && length === 1
                      ? buffer.readUInt8(offset) !== 0
                      : buffer.toString('utf8', offset, offset + length);
            values.push({ tag, name, value });
            offset += length;
            previousName = name;
        }
        throw new ConnectorError('IPP-afsluiting ontbreekt.');
    }
}
