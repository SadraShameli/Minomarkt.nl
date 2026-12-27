import { captureRequestError } from '@sentry/nextjs';
import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';

export const onRequestError = captureRequestError;

export async function register(): Promise<void> {
    if (
        process.env.NEXT_RUNTIME !== 'nodejs' ||
        process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD
    ) {
        return;
    }
    const { startObserving } =
        await import('~/features/error-reports/start-server');
    startObserving();
    const { startPlannedPages } = await import('~/content/planned-pages');
    void startPlannedPages();
}
