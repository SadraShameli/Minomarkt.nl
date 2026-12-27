import { readAuthority } from '@minomarkt/infra/local/certificate';
import { openDoor } from '@minomarkt/infra/local/gateway';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { z } from 'zod';

const SocketOfBun = z
    .custom<new (address: string, options: Bun.WebSocketOptions) => WebSocket>(
        (value) => typeof value === 'function',
    )
    .parse(WebSocket);

let program: ReturnType<typeof startProgram>;
let door: Awaited<ReturnType<typeof openDoor>>;
let tls: { ca: string };

function startProgram() {
    return Bun.serve<{ proto: string | null }>({
        hostname: '127.0.0.1',
        port: 0,
        fetch: async (request, server) => {
            const proto = request.headers.get('x-forwarded-proto');
            if (server.upgrade(request, { data: { proto } })) {
                return undefined;
            }
            const headers = new Headers({
                'x-host': request.headers.get('host') ?? '',
                'x-proto': proto ?? '',
            });
            headers.append('set-cookie', '__Host-a=1; Secure; Path=/');
            headers.append('set-cookie', 'b=2');
            return new Response(await request.text(), { headers });
        },
        websocket: {
            message: (socket, message) => {
                socket.send(`${socket.data.proto} ${String(message)}`);
            },
        },
    });
}

beforeEach(async () => {
    program = startProgram();
    door = await openDoor(0, program.port ?? 0);
    tls = { ca: await readAuthority() };
});

afterEach(async () => {
    door.stop();
    await program.stop(true);
});

it('says https to the program and keeps the address', async () => {
    const answer = await fetch(`${door.address}/app`, {
        method: 'POST',
        body: 'inhoud',
        headers: { 'x-forwarded-proto': 'http' },
        tls,
    });

    expect(await answer.text()).toBe('inhoud');
    expect(answer.headers.get('x-proto')).toBe('https');
    expect(answer.headers.get('x-host')).toBe(new URL(door.address).host);
    expect(answer.headers.getSetCookie()).toEqual([
        '__Host-a=1; Secure; Path=/',
        'b=2',
    ]);
});

it('passes a live connection through', async () => {
    const socket = new SocketOfBun(door.address.replace('https:', 'wss:'), {
        tls,
    });
    const answer = await new Promise((resolve, reject) => {
        socket.addEventListener('open', () => socket.send('hallo'));
        socket.addEventListener('message', (event) => resolve(event.data));
        socket.addEventListener('error', reject);
    });
    socket.close();

    expect(answer).toBe('https hallo');
});

it('says that a program is not there yet', async () => {
    await program.stop(true);

    expect((await fetch(door.address, { tls })).status).toBe(502);
});

it('passes only the reading of one photo on to the site', async () => {
    const site = Bun.serve({
        fetch: () => new Response('foto'),
        hostname: '127.0.0.1',
        port: 0,
    });
    const staffDoor = await openDoor(0, program.port ?? 0, site.port);
    const ask = async (path: string, method = 'GET'): Promise<string> => {
        const answer = await fetch(`${staffDoor.address}${path}`, {
            method,
            tls,
        });
        return answer.text();
    };
    try {
        expect(await ask('/api/media/file/soep.webp')).toBe('foto');
        expect(await ask('/api/media/file/soep.webp?prefix=a')).toBe('foto');
        for (const [path, method] of [
            ['/api/media/file/soep.webp', 'POST'],
            ['/api/media/file/soep.webp', 'DELETE'],
            ['/api/media/file/', 'GET'],
            ['/api/media/file/a/b', 'GET'],
            ['/api/media/1', 'GET'],
            ['/api/pages', 'GET'],
        ] as const) {
            expect(await ask(path, method)).toBe('');
        }
    } finally {
        staffDoor.stop();
        await site.stop(true);
    }
});
