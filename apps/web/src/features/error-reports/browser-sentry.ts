import {
    makeReportOptions,
    SENTRY_TUNNEL,
} from '@minomarkt/observability/report-options';
import { init } from '@sentry/nextjs';

import { recordWhenAllowed, stopBeforePrivatePage } from './recording';

export function startSentry(goingTo: string | null): void {
    const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
    if (!dsn) {
        return;
    }
    const client = init({
        ...makeReportOptions({
            commit: process.env.NEXT_DEPLOYMENT_ID,
            dsn,
            program: 'browser',
        }),
        replaysOnErrorSampleRate: 1,
        replaysSessionSampleRate: 0,
        tunnel: SENTRY_TUNNEL,
    });
    if (client) {
        recordWhenAllowed(client);
        if (goingTo !== null) {
            stopBeforePrivatePage(goingTo);
        }
    }
}

export { stopBeforePrivatePage } from './recording';
export { captureException, captureRouterTransitionStart } from '@sentry/nextjs';
