import { mayLeave, OutsideService } from '@minomarkt/shared/mode';

import { cleanLogs } from './logs.ts';
import {
    type Integration,
    makeReportOptions,
    type ReportOptions,
} from './report-options.ts';

interface Starting {
    readonly integrations?: readonly Integration[];
    readonly program: string;
    readonly start: (options: ReportOptions) => unknown;
}

export function startReports({
    integrations,
    program,
    start,
}: Starting): void {
    cleanLogs();
    const { SENTRY_DSN: dsn, SHOP_COMMIT: commit } = process.env;
    if (!dsn || !mayLeave(OutsideService.ErrorReports)) {
        return;
    }
    start(makeReportOptions({ commit, dsn, integrations, program }));
}
