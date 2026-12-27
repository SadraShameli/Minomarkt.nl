import { makeReportOptions } from '@minomarkt/observability/report-options';
import { ConsentKind } from '@minomarkt/shared/values/people';
import {
    captureException,
    captureRouterTransitionStart,
    init,
} from '@sentry/nextjs';

import { beforeStatisticsStop, whenAllowed } from '~/features/consent';
import { isPrivateAddress } from '~/features/measuring';

import { Recording } from './recording';

const REPORTS_ADDRESS = '/monitoring';

export function startInBrowser(
    dsn: string,
    waiting: readonly unknown[],
    start = init,
): (address: string, kind: string) => void {
    const client = start({
        ...makeReportOptions({
            commit: process.env.NEXT_DEPLOYMENT_ID || undefined,
            dsn,
            program: 'browser',
        }),
        replaysOnErrorSampleRate: 1,
        replaysSessionSampleRate: 0,
        tunnel: REPORTS_ADDRESS,
    });
    for (const error of waiting) {
        captureException(error);
    }
    const recording = new Recording((integration) =>
        client?.addIntegration(integration),
    );
    whenAllowed(ConsentKind.Statistics, () => {
        if (!isPrivateAddress(window.location.href)) {
            recording.start();
        }
    });
    beforeStatisticsStop(() => recording.stop());
    return (address, kind) => {
        if (isPrivateAddress(new URL(address, window.location.href).href)) {
            recording.stop();
        }
        captureRouterTransitionStart(address, kind);
    };
}
