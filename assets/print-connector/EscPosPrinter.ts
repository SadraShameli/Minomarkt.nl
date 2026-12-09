import iconv from 'iconv-lite';
import { createConnection } from 'node:net';

import type { PreparedPrint } from '~/print-connector/PrinterAdapter';
import type { ClaimedJob } from '~/printing/contracts';

import { ConnectorError } from '~/print-connector/ConnectorError';
import { PrinterAdapter } from '~/print-connector/PrinterAdapter';
import { PaperLayout } from '~/printing/protocol';

export class EscPosPrinter extends PrinterAdapter {
    private static readonly TIMEOUT_MS = 10000;
    private static readonly COLUMNS = 48;
    private static readonly DEFAULT_PORT = 9100;

    constructor(
        private readonly uri: URL,
        private readonly cut: boolean,
    ) {
        super();
    }

    async preflight(): Promise<void> {
        await this.send();
    }

    async prepare(job: ClaimedJob): Promise<PreparedPrint> {
        if (job.layout !== PaperLayout.Thermal)
            throw new ConnectorError(
                'ESC/POS ondersteunt alleen thermische bonnen.',
            );
        const data = job.data;
        const divider = '-'.repeat(EscPosPrinter.COLUMNS);
        const lines = [
            data.brand,
            `#${data.number}`,
            data.createdLabel,
            divider,
            ...data.rows.map((row) => `${row.label}: ${row.value}`),
            divider,
        ];
        for (const item of data.items) {
            lines.push(...this.wrap(`${item.qty}x ${item.name}`), item.amount);
            for (const meta of item.meta)
                lines.push(...this.wrap(`  ${meta.key}: ${meta.value}`));
        }
        lines.push(
            divider,
            ...data.fees.map((fee) => `${fee.label}: ${fee.amount}`),
            `${data.i18n.totalLabel}: ${data.total}`,
        );
        if (data.note) lines.push(divider, ...this.wrap(data.note));
        const body = iconv.encode(
            (lines.join('\n') + '\n\n\n').replace(
                /[\x00-\x09\x0b-\x1f\x7f]/g,
                '',
            ),
            'cp858',
        );
        const bytes = Buffer.concat([
            Buffer.from([0x1b, 0x40, 0x1b, 0x74, 0x13]),
            body,
            ...(this.cut ? [Buffer.from([0x1d, 0x56, 0x00])] : []),
        ]);
        return { job, bytes };
    }

    async submit(prepared: PreparedPrint) {
        await this.send(prepared.bytes);
        return {
            printerJobId: '',
            message:
                'ESC/POS-data verzonden; deze verbinding bevestigt geen fysieke afdruk.',
        };
    }

    private wrap(text: string): string[] {
        const output: string[] = [];
        for (const line of text
            .replace(/[\x00-\x09\x0b-\x1f\x7f]/g, '')
            .split('\n')) {
            let remaining = line;
            while (remaining.length > EscPosPrinter.COLUMNS) {
                const space = remaining.lastIndexOf(' ', EscPosPrinter.COLUMNS);
                const end = space > 0 ? space : EscPosPrinter.COLUMNS;
                output.push(remaining.slice(0, end));
                remaining = remaining.slice(end).trimStart();
            }
            output.push(remaining);
        }
        return output;
    }

    private send(bytes?: Buffer): Promise<void> {
        return new Promise((resolve, reject) => {
            let written = false;
            let settled = false;
            let flushed = false;
            const socket = createConnection({
                host: this.uri.hostname.replace(/^\[|\]$/g, ''),
                port: Number(this.uri.port) || EscPosPrinter.DEFAULT_PORT,
            });
            const finish = (error?: ConnectorError): void => {
                if (settled) return;
                settled = true;
                socket.destroy();
                if (error) reject(error);
                else resolve();
            };
            socket.setTimeout(EscPosPrinter.TIMEOUT_MS);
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
                if (!settled)
                    finish(
                        !hadError && flushed
                            ? undefined
                            : new ConnectorError(
                                  'Printerverbinding onverwacht gesloten.',
                                  written,
                              ),
                    );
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
