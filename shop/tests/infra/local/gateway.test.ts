import { afterEach, beforeEach, expect, it } from 'vitest';

import { readAuthority } from '../../../infra/local/certificate.ts';
import { openDoor } from '../../../infra/local/gateway.ts';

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
    const socket = new WebSocket(door.address.replace('https:', 'wss:'), {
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
