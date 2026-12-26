import { mayLeave, OutsideService } from '@minomarkt/shared/mode';
import type { ErrorsSettings } from '@minomarkt/shared/settings/errors';
import type { BunOptions, ExhaustiveDataCollection } from '@sentry/bun';

import { cleanReport } from './clean.ts';
import { followErrorsSettings, readErrorsSettings } from './settings.ts';

export const ReportSide = {
    Browser: 'browser',
    Server: 'server',
} as const;

export type ReportSide = (typeof ReportSide)[keyof typeof ReportSide];

type ReportOptions = Pick<
    BunOptions,
    | 'beforeBreadcrumb'
    | 'beforeSend'
    | 'beforeSendLog'
    | 'beforeSendMetric'
    | 'beforeSendTransaction'
    | 'dataCollection'
    | 'dsn'
    | 'environment'
    | 'initialScope'
    | 'maxBreadcrumbs'
    | 'release'
    | 'traceLifecycle'
    | 'tracesSampler'
>;

interface ReportParts {
    readonly commit: string | undefined;
    readonly program: string;
    readonly readSettings: () => ErrorsSettings;
    readonly side: ReportSide;
}

const COLLECT_NOTHING = {
    cookies: false,
    databaseQueryData: false,
    frameContextLines: 0,
    genAI: { inputs: false, outputs: false },
    graphQL: { document: false, variables: false },
    httpBodies: [],
    httpHeaders: { request: false, response: false },
    mcp: { inputs: false, outputs: false },
    queues: false,
    stackFrameVariables: false,
    urlQueryParams: false,
    userInfo: false,
} satisfies ExhaustiveDataCollection;

export function makeReportOptions({
    commit,
    program,
    readSettings,
    side,
}: ReportParts): ReportOptions {
    const { browserDsn, environment, serverDsn } = readSettings();
    return {
        beforeBreadcrumb: () => null,
        beforeSend: (event, hint) => {
            hint.attachments = [];
            const { enabled, sendPersonalData } = readSettings();
            return enabled
                ? { ...cleanReport(event, sendPersonalData), type: undefined }
                : null;
        },
        beforeSendLog: () => null,
        beforeSendMetric: () => null,
        beforeSendTransaction: (event, hint) => {
            hint.attachments = [];
            const { enabled, sendPersonalData } = readSettings();
            return enabled
                ? {
                      ...cleanReport(event, sendPersonalData),
                      type: 'transaction',
                  }
                : null;
        },
        dataCollection: COLLECT_NOTHING,
        dsn: side === ReportSide.Server ? serverDsn : browserDsn,
        environment: environment || undefined,
        initialScope: { tags: { program } },
        maxBreadcrumbs: 0,
        release: commit,
        traceLifecycle: 'static',
        tracesSampler: () => {
            const { browserTraces, enabled, serverTraces } = readSettings();
            if (!enabled) {
                return 0;
            }
            return side === ReportSide.Server ? serverTraces : browserTraces;
        },
    };
}

interface Starting {
    readonly program: string;
    readonly read?: () => Promise<ErrorsSettings | null>;
    readonly redisAddress: string;
    readonly start: (options: ReportOptions) => unknown;
}

export async function startReports({
    program,
    redisAddress,
    read = () => readErrorsSettings(redisAddress),
    start,
}: Starting): Promise<void> {
    if (!mayLeave(OutsideService.ErrorReports)) {
        return;
    }
    let hasStarted = false;
    let current: ErrorsSettings | null = null;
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
                    commit: process.env.SHOP_COMMIT || undefined,
                    program,
                    readSettings: () => current ?? settings,
                    side: ReportSide.Server,
                }),
            );
        },
    });
}
