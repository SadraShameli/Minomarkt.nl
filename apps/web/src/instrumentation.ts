import type { Instrumentation } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';

export const onRequestError: Instrumentation.onRequestError = async (
    ...failure
) => {
    if (process.env.NEXT_RUNTIME === 'nodejs') {
        const { reportRequestError } =
            await import('~/features/error-reports/report-request-error');
        await reportRequestError(...failure);
    }
};

export async function register(): Promise<void> {
    if (
        process.env.NEXT_RUNTIME !== 'nodejs' ||
        process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD
    ) {
        return;
    }
    const { startObserving } =
        await import('~/features/error-reports/start-server');
    await startObserving();
    const { startPlannedPages } = await import('~/content/planned-pages');
    void startPlannedPages();
}
