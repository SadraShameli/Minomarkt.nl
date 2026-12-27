import { randomInt } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:net';

const LOWEST_PORT = 20_000;
const HIGHEST_PORT = 32_000;
const HOSTS = ['127.0.0.1', '::'] as const;

export const PORT_NAMES = [
    'POSTGRES_PORT',
    'REDIS_PORT',
    'SITE_PORT',
    'MEDUSA_PORT',
    'WORKER_PORT',
    'RENDER_PORT',
    'GATEWAY_SITE_PORT',
    'GATEWAY_DASHBOARD_PORT',
    'MOLLIE_PORT',
    'OUTSIDE_PORT',
    'TELEGRAM_PORT',
] as const;

export type PortName = (typeof PORT_NAMES)[number];

export type Ports = Readonly<Record<PortName, number>>;

type Look = (port: number) => Promise<boolean>;

export class PortProblem extends Error {
    public constructor(name: PortName, port: number) {
        super(
            `Poort ${port} is bezet door een ander programma. Stop dat programma, of haal de regel ${name} weg uit .env.local. Start daarna opnieuw.`,
        );
    }
}

async function canListen(port: number, host: string): Promise<boolean> {
    const server = createServer();
    try {
        server.listen({ host, port });
        await once(server, 'listening');
        server.close();
        await once(server, 'close');
        return true;
    } catch {
        return false;
    }
}

export async function isFree(port: number): Promise<boolean> {
    for (const host of HOSTS) {
        if (!(await canListen(port, host))) {
            return false;
        }
    }
    return true;
}

function readPort(name: PortName, value: string): number {
    const port = Number(value);
    if (!Number.isInteger(port) || port < 1 || port > 65_535) {
        throw new Error(
            `${name} in .env.local is geen goede poort. Haal die regel weg en start opnieuw.`,
        );
    }
    return port;
}

async function findFreePort(
    taken: ReadonlySet<number>,
    look: Look,
): Promise<number> {
    let port = randomInt(LOWEST_PORT, HIGHEST_PORT);
    while (taken.has(port) || !(await look(port))) {
        port = randomInt(LOWEST_PORT, HIGHEST_PORT);
    }
    return port;
}

export async function choosePorts(
    kept: Readonly<Record<string, string>>,
    look: Look = isFree,
): Promise<Ports> {
    const chosen = new Map<PortName, number>();
    for (const name of PORT_NAMES) {
        const value = kept[name];
        if (value) {
            const port = readPort(name, value);
            if (!(await look(port))) {
                throw new PortProblem(name, port);
            }
            chosen.set(name, port);
        }
    }
    const portOf = async (name: PortName): Promise<number> => {
        const port =
            chosen.get(name) ??
            (await findFreePort(new Set(chosen.values()), look));
        chosen.set(name, port);
        return port;
    };
    return {
        POSTGRES_PORT: await portOf('POSTGRES_PORT'),
        REDIS_PORT: await portOf('REDIS_PORT'),
        SITE_PORT: await portOf('SITE_PORT'),
        MEDUSA_PORT: await portOf('MEDUSA_PORT'),
        WORKER_PORT: await portOf('WORKER_PORT'),
        RENDER_PORT: await portOf('RENDER_PORT'),
        GATEWAY_SITE_PORT: await portOf('GATEWAY_SITE_PORT'),
        GATEWAY_DASHBOARD_PORT: await portOf('GATEWAY_DASHBOARD_PORT'),
        MOLLIE_PORT: await portOf('MOLLIE_PORT'),
        OUTSIDE_PORT: await portOf('OUTSIDE_PORT'),
        TELEGRAM_PORT: await portOf('TELEGRAM_PORT'),
    };
}
