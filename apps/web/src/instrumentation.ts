import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import type { Instrumentation } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';

const STOPS_WITHIN_MS = 50_000;

export const onRequestError: Instrumentation.onRequestError = async (
    ...failure
) => {
    if (
        process.env.NEXT_RUNTIME !== 'nodejs' ||
        !process.env.NEXT_PUBLIC_SENTRY_DSN
    ) {
        return;
    }
    const { reportRequestError } =
        await import('@minomarkt/observability/server-sentry');
    await reportRequestError(...failure);
};

export async function register(): Promise<void> {
    if (process.env.NEXT_RUNTIME !== 'nodejs') {
        return;
    }
    const { letSentryAskOutsidePages } = await import('~/server/outside-page');
    letSentryAskOutsidePages();
    if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) {
        return;
    }
    const { endWithoutWaiting, stopAtOnce } = await import('~/server/stopping');
    endWithoutWaiting(STOPS_WITHIN_MS);
    await import('~/environment').catch(stopAtOnce);
    const { cleanLogs } = await import('@minomarkt/observability/logs');
    cleanLogs();
    const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
    if (dsn && mayLeave(OutsideService.ErrorReports, dsn)) {
        const { startServerReports } =
            await import('@minomarkt/observability/server-sentry');
        startServerReports(dsn);
    }
    if (process.env.TELEMETRY_URL) {
        const { startTelemetry } = await import('~/server/telemetry');
        await startTelemetry();
    }
    const { checkPhotoLibrary } =
        await import('~/features/error-reports/photo-library');
    void checkPhotoLibrary();
}
