import { subscribe } from 'node:diagnostics_channel';
import { Server } from 'node:http';

import { cleanLogs } from '@minomarkt/observability/logs';
import { startReports } from '@minomarkt/observability/sentry';

import { ADDRESS_WORDS } from '~/api/rules/index';

const LISTENS = 'tracing:net.server.listen:asyncStart';

const { KEEP_ALIVE_TIMEOUT, WORKER_MODE } = process.env;

if (KEEP_ALIVE_TIMEOUT !== undefined) {
    const milliseconds = Number(KEEP_ALIVE_TIMEOUT);
    subscribe(LISTENS, (message) => {
        if (
            typeof message === 'object' &&
            message !== null &&
            'server' in message &&
            message.server instanceof Server
        ) {
            message.server.keepAliveTimeout = milliseconds;
        }
    });
}

cleanLogs();
startReports(WORKER_MODE === 'worker' ? 'worker' : 'medusa', ADDRESS_WORDS);
