import { subscribe } from 'node:diagnostics_channel';
import { IncomingMessage, ServerResponse } from 'node:http';

import { hasFigures, noteRequest } from './figures.ts';

const STARTS = 'http.server.request.start';
const METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'POST']);
const OTHER_METHOD = '_OTHER';
const LEFT = 'left';

interface Exchange {
    readonly request: IncomingMessage;
    readonly response: ServerResponse;
}

export interface Answered {
    readonly address: string;
    readonly request: IncomingMessage;
    readonly status: number;
}

function isExchange(message: unknown): message is Exchange {
    return (
        typeof message === 'object' &&
        message !== null &&
        'request' in message &&
        message.request instanceof IncomingMessage &&
        'response' in message &&
        message.response instanceof ServerResponse
    );
}

export function aboutRequest(
    method: string,
    route: string,
    status: number | null,
) {
    return {
        'http.request.method': METHODS.has(method) ? method : OTHER_METHOD,
        'http.response.status_class':
            status === null ? LEFT : `${Math.trunc(status / 100)}xx`,
        'http.route': route,
    };
}

export function watchRequests(routeOf: (answered: Answered) => string): void {
    if (!hasFigures()) {
        return;
    }
    subscribe(STARTS, (message) => {
        if (!isExchange(message)) {
            return;
        }
        const { request, response } = message;
        const { method = '', url: address = '/' } = request;
        const startedAt = performance.now();
        response.once('close', () => {
            const { statusCode: status, writableFinished: isWhole } = response;
            noteRequest(
                aboutRequest(
                    method,
                    routeOf({ address, request, status }),
                    isWhole ? status : null,
                ),
                (performance.now() - startedAt) / 1000,
            );
        });
    });
}
