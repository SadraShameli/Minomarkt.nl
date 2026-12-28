import { createConnection } from 'node:net';

import type { ClaimedJob } from '@minomarkt/shared/shapes/print-connector';
import type { ReceiptData } from '@minomarkt/shared/shapes/receipt';
import { PaperLayout } from '@minomarkt/shared/values/order';
import iconv from 'iconv-lite';

import { ConnectorError } from './connector-error.ts';
import type {
    PreparedPrint,
    PrinterAdapter,
    PrinterSubmission,
} from './printer-adapter.ts';
import type { ReceiptDrawing } from './receipt-drawing.ts';
import { toRaster } from './receipt-raster.ts';

const TIMEOUT_MS = 10_000;
const COLUMNS = 48;
const DEFAULT_PORT = 9100;
const CODE_PAGE = 'cp858';
const RESET = Buffer.from([0x1b, 0x40]);
const CHOOSE_CODE_PAGE = Buffer.from([0x1b, 0x74, 0x13]);
const FEED = Buffer.from('\n\n\n');
const CUT = Buffer.from([0x1d, 0x56, 0x00]);
const CONTROL_SIGNS = /(?!\n)[\p{Cc}\u2066-\u2069]/gu;
const BRACKETS = /^\[|\]$/g;

function wrap(text: string): string[] {
    const output: string[] = [];
    for (const line of text.replaceAll(CONTROL_SIGNS, '').split('\n')) {
        let remaining = line;
        while (remaining.length > COLUMNS) {
            const space = remaining.lastIndexOf(' ', COLUMNS);
            const end = space > 0 ? space : COLUMNS;
            output.push(remaining.slice(0, end));
            remaining = remaining.slice(end).trimStart();
        }
        output.push(remaining);
    }
    return output;
}

function toText(data: ReceiptData): string {
    const divider = '-'.repeat(COLUMNS);
    const lines = [
        data.brand,
        `#${data.number}`,
        data.createdLabel,
        divider,
        ...data.rows.map((row) => `${row.label}: ${row.value}`),
        divider,
    ];
    for (const item of data.items) {
        lines.push(...wrap(`${item.qty}x ${item.name}`), item.amount);
        for (const { key, value } of item.meta) {
            lines.push(...wrap(`  ${key}: ${value}`));
        }
    }
    lines.push(
        divider,
        ...data.fees.map((fee) => `${fee.label}: ${fee.amount}`),
        `${data.i18n.totalLabel}: ${data.total}`,
    );
    if (data.note) {
        lines.push(divider, ...wrap(data.note));
    }
    return lines.join('\n').replaceAll(CONTROL_SIGNS, '');
}

function toLetters(text: string): Buffer | null {
    const letters = iconv.encode(text, CODE_PAGE);
    return iconv.decode(letters, CODE_PAGE) === text
        ? Buffer.concat([CHOOSE_CODE_PAGE, letters])
        : null;
}

export class EscPosPrinter implements PrinterAdapter {
    public constructor(
        private readonly uri: URL,
        private readonly cut: boolean,
        private readonly drawing: ReceiptDrawing,
    ) {}

    public async preflight(): Promise<void> {
        this.drawing.requireBrowser();
        await this.send();
    }

    public async prepare(job: ClaimedJob): Promise<PreparedPrint> {
        if (job.layout !== PaperLayout.Thermal) {
            throw new ConnectorError(
                'ESC/POS ondersteunt alleen thermische bonnen.',
            );
        }
        const body =
            toLetters(toText(job.data)) ??
            toRaster(await this.drawing.picture(job));
        const bytes = Buffer.concat([
            RESET,
            body,
            FEED,
            ...(this.cut ? [CUT] : []),
        ]);
        return { job, bytes };
    }

    public async submit({ bytes }: PreparedPrint): Promise<PrinterSubmission> {
        await this.send(bytes);
        return {
            printerJobId: '',
            message:
                'ESC/POS-data verzonden; deze verbinding bevestigt geen fysieke afdruk.',
        };
    }

    private send(bytes?: Buffer): Promise<void> {
        return new Promise((resolve, reject) => {
            let written = false;
            let settled = false;
            let flushed = false;
            const socket = createConnection({
                host: this.uri.hostname.replaceAll(BRACKETS, ''),
                port: Number(this.uri.port) || DEFAULT_PORT,
            });
            const finish = (error?: ConnectorError): void => {
                if (settled) {
                    return;
                }
                settled = true;
                socket.destroy();
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            };
            socket.setTimeout(TIMEOUT_MS);
            socket.once('timeout', () =>
                finish(
                    new ConnectorError('De printer reageert niet.', written),
                ),
            );
            socket.once('error', () =>
                finish(
                    new ConnectorError(
                        'Verbinding met de bonprinter mislukt.',
                        written,
                    ),
                ),
            );
            socket.once('close', (hadError) => {
                if (!settled) {
                    finish(
                        !hadError && flushed
                            ? undefined
                            : new ConnectorError(
                                  'Printerverbinding onverwacht gesloten.',
                                  written,
                              ),
                    );
                }
            });
            socket.once('connect', () => {
                if (!bytes) {
                    finish();
                    return;
                }
                written = true;
                socket.end(bytes, () => {
                    flushed = true;
                });
            });
        });
    }
}
