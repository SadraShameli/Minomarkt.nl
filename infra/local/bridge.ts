import { connect, createServer, type Server } from 'node:net';
import { networkInterfaces } from 'node:os';

import { z } from 'zod';

const HERE = '127.0.0.1';

export function bridgeAddress(): string | undefined {
    return networkInterfaces().docker0?.find(({ family }) => family === 'IPv4')
        ?.address;
}

export function openBridge(port: number, address: string): Server {
    return createServer((inside) => {
        const outside = connect(port, HERE);
        inside.on('error', () => outside.destroy());
        outside.on('error', () => inside.destroy());
        inside.pipe(outside).pipe(inside);
    }).listen(port, address);
}

if (import.meta.main) {
    const port = z.coerce.number().int().positive();
    const { MOLLIE_PORT, OUTSIDE_PORT, TELEGRAM_PORT } = z
        .object({
            MOLLIE_PORT: port,
            OUTSIDE_PORT: port,
            TELEGRAM_PORT: port,
        })
        .parse(process.env);
    const address = bridgeAddress();
    if (address === undefined) {
        throw new Error('Docker has no bridge on this computer.');
    }
    for (const pretend of [MOLLIE_PORT, OUTSIDE_PORT, TELEGRAM_PORT]) {
        openBridge(pretend, address);
    }
}
