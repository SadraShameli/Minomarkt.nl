import { once } from 'node:events';
import { createServer } from 'node:http';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import { LOCALHOST } from '../places.ts';
import type { Settings } from '../run-command.ts';

const REFUSED = 502;
const ARRIVAL_MS = 250;

const WATCH_HTTPS = fileURLToPath(new URL('watch-https.ts', import.meta.url));

export class Outside {
    private readonly addresses: string[] = [];

    private readonly server = createServer((request, response) => {
        this.addresses.push(this.addressOf(request.url ?? ''));
        response.writeHead(REFUSED).end();
    });

    private constructor() {
        this.server.on('connect', (request, socket) => {
            this.addresses.push(this.addressOf(`https://${request.url}`));
            socket.end(`HTTP/1.1 ${REFUSED} Refused\r\n\r\n`);
        });
    }

    public static async started(): Promise<Outside> {
        const outside = new Outside();
        outside.server.listen(0, LOCALHOST);
        await once(outside.server, 'listening');
        return outside;
    }

    public get settings(): Settings {
        const address = this.server.address();
        if (address === null || typeof address === 'string') {
            throw new Error('Nobody listens for calls to the outside.');
        }
        const proxy = `http://${LOCALHOST}:${address.port}`;
        const inside = `${LOCALHOST},localhost`;
        return {
            BUN_OPTIONS: `--preload ${WATCH_HTTPS}`,
            HTTP_PROXY: proxy,
            HTTPS_PROXY: proxy,
            NO_PROXY: inside,
            http_proxy: proxy,
            https_proxy: proxy,
            no_proxy: inside,
        };
    }

    public async takeAddresses(): Promise<string[]> {
        await wait(ARRIVAL_MS);
        return [...new Set(this.addresses.splice(0))];
    }

    public async takeHosts(): Promise<string[]> {
        const addresses = await this.takeAddresses();
        return [
            ...new Set(
                addresses.map((address) => address.replace(/\/.*$/s, '')),
            ),
        ];
    }

    public async stop(): Promise<void> {
        const closed = once(this.server, 'close');
        this.server.close();
        this.server.closeAllConnections();
        await closed;
    }

    private addressOf(asked: string): string {
        if (!URL.canParse(asked)) {
            return asked.replace(/^\//, '');
        }
        const { hostname, pathname } = new URL(asked);
        return `${hostname}${pathname}`;
    }
}
