import { SENTRY_TUNNEL } from '@minomarkt/observability/report-options';
import {
    init,
    rewriteFramesIntegration,
    serveTunnelIntegration,
} from '@sentry/nextjs';
import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';

import { withAbsoluteFilename } from '~/features/error-reports/frames';

export { captureRequestError as onRequestError } from '@sentry/nextjs';

export async function register(): Promise<void> {
    if (
        process.env.NEXT_RUNTIME !== 'nodejs' ||
        process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD
    ) {
        return;
    }
    await import('~/environment').catch(() => process.exit(1));
    const { startReports } = await import('@minomarkt/observability/sentry');
    startReports({
        integrations: [
            serveTunnelIntegration({ ...SENTRY_TUNNEL, intercept: false }),
            rewriteFramesIntegration({ iteratee: withAbsoluteFilename }),
        ],
        program: 'web',
        start: init,
    });
    const { checkPhotoLibrary } =
        await import('~/features/error-reports/photo-library');
    void checkPhotoLibrary();
}
