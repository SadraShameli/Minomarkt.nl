import { createServer, type Server } from 'node:http';
import { connect } from 'node:net';

import { SITE } from './run.ts';

const HTTPS = 443;
const PAYMENTS = /(?:^|\.)mollie\.com$/;

interface Destination {
    host: string;
    port: number;
}

export class Gateway {
    private constructor(
        private readonly server: Server,
        public readonly address: string,
    ) {}

    public static async open(shopPort: number): Promise<Gateway> {
        const server = createServer((_, response) => {
            response.writeHead(403).end();
        });
        server.on('connect', (request, client, head) => {
            const destination = Gateway.destination(
                request.url ?? '',
                shopPort,
            );
            client.on('error', () => client.destroy());
            if (!destination) {
                client.end('HTTP/1.1 403 Forbidden\r\n\r\n');

                return;
            }
            const shop = connect(destination.port, destination.host, () => {
                client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
                shop.write(head);
                shop.pipe(client).pipe(shop);
            });
            shop.on('error', () => client.destroy());
            client.on('close', () => shop.destroy());
        });
        await new Promise<void>((resolve) => {
            server.listen(0, '127.0.0.1', resolve);
        });
        const address = server.address();
        if (address === null || typeof address === 'string') {
            throw new Error('The gateway got no port.');
        }

        return new Gateway(server, `http://127.0.0.1:${address.port}`);
    }

    public close(): void {
        this.server.closeAllConnections();
        this.server.close();
    }

    private static destination(
        target: string,
        shopPort: number,
    ): Destination | null {
        const [host = '', port] = target.split(':');
        if (Number(port) !== HTTPS) {
            return null;
        }
        if (host === SITE.host) {
            return { host: '127.0.0.1', port: shopPort };
        }

        return PAYMENTS.test(host) ? { host, port: HTTPS } : null;
    }
}
