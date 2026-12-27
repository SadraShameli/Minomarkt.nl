import { SENTRY_TUNNEL } from '@minomarkt/observability/report-options';
import { init, serveTunnelIntegration } from '@sentry/nextjs';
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
    const { startReports } = await import('@minomarkt/observability/sentry');
    startReports({
        integrations: [
            serveTunnelIntegration({ ...SENTRY_TUNNEL, intercept: false }),
        ],
        program: 'web',
        start: init,
    });
}
