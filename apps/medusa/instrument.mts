import { subscribe } from 'node:diagnostics_channel';
import { type IncomingMessage, Server } from 'node:http';

import { startFigures } from '@minomarkt/observability/figures';
import { startLogLines } from '@minomarkt/observability/log-lines';
import { cleanLogs } from '@minomarkt/observability/logs';
import { startProfiles } from '@minomarkt/observability/profiles';
import { watchRequests } from '@minomarkt/observability/requests';
import { startReports } from '@minomarkt/observability/sentry';
import { visitorAddress } from '@minomarkt/observability/visitor-address';

import { ADDRESS_WORDS } from '~/api/rules/index';

const LISTENS = 'tracing:net.server.listen:asyncStart';

const OTHER_ROUTE = '~other';

const {
    KEEP_ALIVE_TIMEOUT,
    TELEMETRY_URL: telemetry,
    WORKER_MODE,
} = process.env;
const program = WORKER_MODE === 'worker' ? 'worker' : 'medusa';

function keepOnlyVisitor({ headers }: IncomingMessage): void {
    const visitor = visitorAddress(String(headers['x-forwarded-for'] ?? ''));
    if (visitor !== null) {
        headers['x-forwarded-for'] = visitor;
    }
}

function routeOf(request: IncomingMessage): string {
    const route: unknown = 'route' in request ? request.route : null;
    return typeof route === 'object' &&
        route !== null &&
        'path' in route &&
        typeof route.path === 'string'
        ? route.path
        : OTHER_ROUTE;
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
startLogLines(program);
startReports(program, ADDRESS_WORDS);
await startFigures(program);
watchRequests(({ request }) => routeOf(request));
startProfiles(program);
if (telemetry) {
    const { startTraces } = await import('~/lib/traces');
    startTraces(program, telemetry);
}
