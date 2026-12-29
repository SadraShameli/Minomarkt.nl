import { subscribe } from 'node:diagnostics_channel';
import { Server } from 'node:http';

import { cleanLogs } from '@minomarkt/observability/logs';
import { startReports } from '@minomarkt/observability/sentry';
import { isTrustedHop } from '@minomarkt/observability/visitor-address';

import { ADDRESS_WORDS } from '~/api/rules/index';

const LISTENS = 'tracing:net.server.listen:asyncStart';

const { KEEP_ALIVE_TIMEOUT, WORKER_MODE } = process.env;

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
    for (const app of message.server.listeners('request')) {
        if ('set' in app && typeof app.set === 'function') {
            app.set('trust proxy', isTrustedHop);
        }
    }
});

cleanLogs();
startReports(WORKER_MODE === 'worker' ? 'worker' : 'medusa', ADDRESS_WORDS);
