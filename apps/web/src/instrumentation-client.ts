import {
    makeReportOptions,
    SENTRY_TUNNEL,
} from '@minomarkt/observability/report-options';
import { captureRouterTransitionStart, init } from '@sentry/nextjs';

import {
    recordWhenAllowed,
    stopBeforePrivatePage,
} from '~/features/error-reports/recording';

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
    const client = init({
        ...makeReportOptions({
            commit: process.env.NEXT_DEPLOYMENT_ID || undefined,
            dsn,
            program: 'browser',
        }),
        replaysOnErrorSampleRate: 1,
        replaysSessionSampleRate: 0,
        tunnel: SENTRY_TUNNEL,
    });
    if (client) {
        recordWhenAllowed(client);
    }
}

export function onRouterTransitionStart(address: string, kind: string): void {
    stopBeforePrivatePage(address);
    captureRouterTransitionStart(address, kind);
}
