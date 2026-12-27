import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import type { ErrorsSettings } from '@minomarkt/shared/settings/errors';

import { cleanLogs } from './logs.ts';
import {
    makeReportOptions,
    type ReportOptions,
    ReportSide,
} from './report-options.ts';
import { followErrorsSettings, readErrorsSettings } from './settings.ts';

interface Starting {
    readonly program: string;
    readonly read?: () => Promise<ErrorsSettings | null>;
    readonly redisAddress: string;
    readonly start: (options: ReportOptions) => unknown;
}

let current: ErrorsSettings | null = null;

export function sendsPersonalData(): boolean {
    return current !== null && current.enabled && current.sendPersonalData;
}

export async function startReports({
    program,
    redisAddress,
    read = () => readErrorsSettings(redisAddress),
    start,
}: Starting): Promise<void> {
    cleanLogs();
    current = null;
    if (!mayLeave(OutsideService.ErrorReports)) {
        return;
    }
    let hasStarted = false;
    await followErrorsSettings({
        read,
        take: (settings) => {
            current = settings;
            if (hasStarted || !settings.enabled || settings.serverDsn === '') {
                return;
            }
            hasStarted = true;
            start(
                makeReportOptions({
                    commit: (process.env.SHOP_COMMIT ?? '') || undefined,
                    program,
                    readSettings: () => current ?? settings,
                    side: ReportSide.Server,
                }),
            );
        },
    });
}
