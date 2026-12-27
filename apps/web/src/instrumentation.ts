import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';

export { captureRequestError as onRequestError } from '@sentry/nextjs';

export async function register(): Promise<void> {
    if (
        process.env.NEXT_RUNTIME !== 'nodejs' ||
        process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD
    ) {
        return;
    }
    await import('zod/compile');
    const { startObserving } =
        await import('~/features/error-reports/start-server');
    startObserving();
}
