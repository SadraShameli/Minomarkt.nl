import http from 'node:http';
import https from 'node:https';
import type { AddressInfo } from 'node:net';
import net from 'node:net';
import type { Duplex } from 'node:stream';

import { z } from 'zod';

import { prepareCertificate } from './certificate.ts';

const HOST = 'localhost';
const READING_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD']);
const PHOTO = /^\/api\/media\/file\/[^/?]+(?:\?.*)?$/;
const NOT_READY = 'Dit programma start nog. Laad de pagina zo opnieuw.';

interface Door {
    readonly address: string;
    readonly stop: () => void;
}

function forwarded(request: http.IncomingMessage): Record<string, string> {
    return {
        'x-forwarded-for':
            [request.headers['x-forwarded-for']].flat()[0] ??
            request.socket.remoteAddress ??
            '127.0.0.1',
        'x-forwarded-host': request.headers.host ?? HOST,
        'x-forwarded-proto': 'https',
    };
}

function passRequest(
    port: number,
    request: http.IncomingMessage,
    response: http.ServerResponse,
): void {
    const onward = http.request({
        host: HOST,
        port,
        method: request.method,
        path: request.url,
        headers: { ...request.headers, ...forwarded(request) },
    });
    onward.on('response', (answer) => {
        response.writeHead(
            answer.statusCode ?? 502,
            answer.statusMessage,
            answer.rawHeaders,
        );
        response.flushHeaders();
        answer.on('error', () => response.destroy());
        answer.pipe(response);
    });
    onward.on('error', () => {
        if (response.headersSent) {
            response.destroy();
            return;
        }
        response.writeHead(502, {
            'content-type': 'text/plain; charset=utf-8',
        });
        response.end(NOT_READY);
    });
    response.on('close', () => onward.destroy());
    request.pipe(onward);
}

function passLiveConnection(
    port: number,
    request: http.IncomingMessage,
    socket: Duplex,
    head: Buffer,
): void {
    const onward = net.connect(port, HOST);
    onward.on('connect', () => {
        const headers = Object.entries({
            ...request.headers,
            ...forwarded(request),
        }).map(([name, value]) => `${name}: ${String(value)}`);
        onward.write(
            [
                `${request.method} ${request.url} HTTP/1.1`,
                ...headers,
                '\r\n',
            ].join('\r\n'),
        );
        onward.write(head);
        socket.pipe(onward).pipe(socket);
    });
    onward.on('error', () => socket.destroy());
    onward.on('close', () => socket.destroy());
    socket.on('error', () => onward.destroy());
    socket.on('close', () => onward.destroy());
}

function isPhoto({ method = '', url = '' }: http.IncomingMessage): boolean {
    return READING_METHODS.has(method) && PHOTO.test(url);
}

export async function openDoor(
    port: number,
    programPort: number,
    photoPort = programPort,
): Promise<Door> {
    const server = https.createServer(
        await prepareCertificate(),
        (request, response) =>
            passRequest(
                isPhoto(request) ? photoPort : programPort,
                request,
                response,
            ),
    );
    server.on('upgrade', (request, socket, head) =>
        passLiveConnection(programPort, request, socket, head),
    );
    server.requestTimeout = 0;
    await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', resolve);
    });
    const { port: opened } = server.address() as AddressInfo;
    return {
        address: `https://${HOST}:${opened}`,
        stop: () => {
            server.close();
            server.closeAllConnections();
        },
    };
}

if (import.meta.main) {
    const port = z.coerce.number().int().positive();
    const ports = z
        .object({
            GATEWAY_SITE_PORT: port,
            GATEWAY_DASHBOARD_PORT: port,
            SITE_PORT: port,
            MEDUSA_PORT: port,
        })
        .parse(process.env);
    const site = await openDoor(ports.GATEWAY_SITE_PORT, ports.SITE_PORT);
    const dashboard = await openDoor(
        ports.GATEWAY_DASHBOARD_PORT,
        ports.MEDUSA_PORT,
        ports.SITE_PORT,
    );
    console.log(`Site: ${site.address}`);
    console.log(`Dashboard: ${dashboard.address}/app`);
}
