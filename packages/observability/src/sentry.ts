import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { httpIntegration, init } from '@sentry/bun';

import { CHOICES } from './choices.ts';
import { reportOptions } from './scrub.ts';

const VISITOR_HEADER = 'x-visitor-ip';

export function startReports(program: string): void {
    const { SENTRY_DSN: dsn, SHOP_COMMIT: release } = process.env;
    if (!dsn || !mayLeave(OutsideService.ErrorReports, dsn)) {
        return;
    }
    init({
        ...reportOptions({
            ...CHOICES,
            addressHeader: VISITOR_HEADER,
            dsn,
            integrations: [httpIntegration({ sessions: false })],
            program,
        }),
        release,
    });
}
