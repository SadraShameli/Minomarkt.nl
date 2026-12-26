import type { ErrorsSettings } from '@minomarkt/shared/settings/errors';
import type { BunOptions, ExhaustiveDataCollection } from '@sentry/bun';

import { cleanReport } from './clean.ts';

export const ReportSide = {
    Browser: 'browser',
    Server: 'server',
} as const;

export type ReportSide = (typeof ReportSide)[keyof typeof ReportSide];

export type ReportSettings = Omit<
    ErrorsSettings,
    'errorReplays' | 'sessionReplays'
>;

export type ReportOptions = Pick<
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
    readonly readSettings: () => ReportSettings;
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
