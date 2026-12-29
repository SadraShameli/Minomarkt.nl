import { subscribe } from 'node:diagnostics_channel';
import { type IncomingMessage, Server } from 'node:http';

import { cleanLogs } from '@minomarkt/observability/logs';
import { startReports } from '@minomarkt/observability/sentry';
import { visitorAddress } from '@minomarkt/observability/visitor-address';

import { ADDRESS_WORDS } from '~/api/rules/index';

const LISTENS = 'tracing:net.server.listen:asyncStart';

const { KEEP_ALIVE_TIMEOUT, WORKER_MODE } = process.env;

function keepOnlyVisitor({ headers }: IncomingMessage): void {
    const visitor = visitorAddress(String(headers['x-forwarded-for'] ?? ''));
    if (visitor !== null) {
        headers['x-forwarded-for'] = visitor;
    }
}

subscribe(LISTENS, (message) => {
    if (
        typeof message !== 'object' ||
        message === null ||
        !('server' in message) ||
        !(message.server instanceof Server)
    ) {
        return;
    }
    if (KEEP_ALIVE_TIMEOUT !== undefined) {
        message.server.keepAliveTimeout = Number(KEEP_ALIVE_TIMEOUT);
    }
    message.server.prependListener('request', keepOnlyVisitor);
});

cleanLogs();
startReports(WORKER_MODE === 'worker' ? 'worker' : 'medusa', ADDRESS_WORDS);
