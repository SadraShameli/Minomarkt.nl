import { mayLeave, OutsideService } from '@minomarkt/shared/mode';

import { cleanLogs } from './logs.ts';
import { makeReportOptions, type ReportOptions } from './report-options.ts';

interface Starting {
    readonly program: string;
    readonly start: (options: ReportOptions) => unknown;
}

export function startReports({ program, start }: Starting): void {
    cleanLogs();
    const { SENTRY_DSN: dsn, SHOP_COMMIT: commit } = process.env;
    if (!dsn || !mayLeave(OutsideService.ErrorReports)) {
        return;
    }
    start(makeReportOptions({ commit: commit || undefined, dsn, program }));
}
