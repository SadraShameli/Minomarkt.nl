import { once } from 'node:events';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import { buffer } from 'node:stream/consumers';
import { setTimeout as wait } from 'node:timers/promises';
import { gunzipSync } from 'node:zlib';

import { z } from 'zod';

const HOST = '127.0.0.1';
const BETWEEN_LOOKS_MS = 25;
const LONGEST_WAIT_MS = 5000;

const SentItem = z.looseObject({});
export type SentItem = z.infer<typeof SentItem>;

interface SentReport {
    readonly items: readonly SentItem[];
    readonly text: string;
}

export function dsnAt(port: number | string): string {
    return `http://invented@${HOST}:${port}/1`;
}

async function readBody(request: IncomingMessage): Promise<string> {
    const bytes = await buffer(request);
    return (
        request.headers['content-encoding'] === 'gzip'
            ? gunzipSync(bytes)
            : bytes
    ).toString();
}

function itemsOf(body: string): SentItem[] {
    return body.split('\n').flatMap((line) => {
        try {
            return [SentItem.parse(JSON.parse(line))];
        } catch {
            return [];
        }
    });
}

export class ReportReceiver {
    private constructor(
        private readonly server: Server,
        private readonly received: readonly SentReport[],
    ) {}

    public static async started(
        port = 0,
        capacity = Infinity,
    ): Promise<ReportReceiver> {
        const received: SentReport[] = [];
        const server = createServer((request, response) => {
            void readBody(request).then((body) => {
                if (request.method === 'POST') {
                    received.push({ items: itemsOf(body), text: body });
                    if (received.length > capacity) {
                        received.shift();
                    }
                }
                response.setHeader('content-type', 'application/json');
                response.end(
                    request.method === 'POST' ? '{}' : JSON.stringify(received),
                );
            });
        });
        server.listen(port, HOST);
        await once(server, 'listening');
        return new ReportReceiver(server, received);
    }

    public get dsn(): string {
        const address = this.server.address();
        if (address === null || typeof address === 'string') {
            throw new Error('Nobody listens for reports.');
        }
        return dsnAt(address.port);
    }

    public get text(): string {
        return this.received.map(({ text }) => text).join('\n');
    }

    public get errors(): readonly SentItem[] {
        return this.received
            .flatMap(({ items }) => items)
            .filter((item) => 'exception' in item);
    }

    public async errorsUntil(count: number): Promise<readonly SentItem[]> {
        const end = Date.now() + LONGEST_WAIT_MS;
        while (this.errors.length < count && Date.now() < end) {
            await wait(BETWEEN_LOOKS_MS);
        }
        return this.errors;
    }

    public async stop(): Promise<void> {
        const closed = once(this.server, 'close');
        this.server.close();
        this.server.closeAllConnections();
        await closed;
    }
}
