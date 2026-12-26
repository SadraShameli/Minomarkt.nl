import { once } from 'node:events';
import { createServer } from 'node:net';

import { expect, it } from 'vitest';

import {
    choosePorts,
    isFree,
    PORT_NAMES,
    PortProblem,
} from '../../../infra/local/ports.ts';

const everythingFree = () => Promise.resolve(true);

it('chooses another port for every program', async () => {
    const ports = await choosePorts({}, everythingFree);

    expect(Object.keys(ports).toSorted()).toEqual([...PORT_NAMES].toSorted());
    expect(new Set(Object.values(ports)).size).toBe(PORT_NAMES.length);
});

it('keeps the ports that were chosen before', async () => {
    const first = await choosePorts({}, everythingFree);
    const kept = Object.fromEntries(
        Object.entries(first).map(([name, port]) => [name, String(port)]),
    );

    expect(await choosePorts(kept, everythingFree)).toEqual(first);
});

it('chooses only the port whose line was removed', async () => {
    const ports = await choosePorts(
        { MEDUSA_PORT: '20001', SITE_PORT: '20000' },
        everythingFree,
    );

    expect(ports.SITE_PORT).toBe(20_000);
    expect(ports.MEDUSA_PORT).toBe(20_001);
    expect([20_000, 20_001]).not.toContain(ports.WORKER_PORT);
});

it('passes over a port that is taken', async () => {
    const seen: number[] = [];
    const ports = await choosePorts({}, (port) => {
        seen.push(port);
        return Promise.resolve(seen.length > 1);
    });

    expect(Object.values(ports)).not.toContain(seen[0]);
});

it('names the kept port that another program has', async () => {
    const start = choosePorts({ SITE_PORT: '20000' }, (port) =>
        Promise.resolve(port !== 20_000),
    );

    await expect(start).rejects.toThrow(PortProblem);
    await expect(start).rejects.toThrow(/20000.*SITE_PORT/);
});

it.each(['tekst', '0', '70000', '80.5'])(
    'refuses %s as a port',
    async (value) => {
        await expect(
            choosePorts({ SITE_PORT: value }, everythingFree),
        ).rejects.toThrow('SITE_PORT');
    },
);

it.each(['127.0.0.1', '::'])(
    'sees a program that listens on %s',
    async (host) => {
        const server = createServer().listen(0, host);
        await once(server, 'listening');
        const address = server.address();
        const port =
            typeof address === 'object' && address !== null
                ? address.port
                : 0;

        expect(await isFree(port)).toBe(false);
        server.close();
        await once(server, 'close');
        expect(await isFree(port)).toBe(true);
    },
);
