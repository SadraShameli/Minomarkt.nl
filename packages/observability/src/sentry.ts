import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import { expressIntegration, httpIntegration, init } from '@sentry/bun';

import { CHOICES } from './choices.ts';
import { reportOptions } from './scrub.ts';
import { visitorAddress } from './visitor-address.ts';

const VISITOR_HEADER = 'x-visitor-ip';

export function startReports(
    program: string,
    addressWords: readonly string[] = [],
): void {
    const { SENTRY_DSN: dsn } = process.env;
    if (!dsn || !mayLeave(OutsideService.ErrorReports, dsn)) {
        return;
    }
    init(
        reportOptions({
            ...CHOICES,
            addressHeader: VISITOR_HEADER,
            addressWords: [...CHOICES.addressWords, ...addressWords],
            dsn,
            integrations: [
                expressIntegration({ shouldHandleError: false }),
                httpIntegration({ sessions: false }),
            ],
            program,
            readAddress: visitorAddress,
        }),
    );
}
