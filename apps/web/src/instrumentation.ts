import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import type { Instrumentation } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';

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
    const { takeRandomOutsidePages } =
        await import('~/server/random-outside-pages');
    takeRandomOutsidePages();
    if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) {
        return;
    }
    await import('~/environment').catch(() => process.exit(1));
    const { cleanLogs } = await import('@minomarkt/observability/logs');
    cleanLogs();
    const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
    if (dsn && mayLeave(OutsideService.ErrorReports, dsn)) {
        const { startServerReports } =
            await import('@minomarkt/observability/server-sentry');
        startServerReports(dsn);
    }
    const { checkPhotoLibrary } =
        await import('~/features/error-reports/photo-library');
    void checkPhotoLibrary();
}
