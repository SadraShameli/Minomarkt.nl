import type { BunOptions, ExhaustiveDataCollection } from '@sentry/bun';

import { cleanReport } from './clean.ts';

const TRACES_SAMPLE_RATE = 0.1;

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
    | 'tracesSampleRate'
>;

interface ReportParts {
    readonly commit: string | undefined;
    readonly dsn: string;
    readonly program: string;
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
    dsn,
    program,
}: ReportParts): ReportOptions {
    return {
        beforeBreadcrumb: () => null,
        beforeSend: (event, hint) => {
            hint.attachments = [];
            return { ...cleanReport(event), type: undefined };
        },
        beforeSendLog: () => null,
        beforeSendMetric: () => null,
        beforeSendTransaction: (event, hint) => {
            hint.attachments = [];
            return { ...cleanReport(event), type: 'transaction' };
        },
        dataCollection: COLLECT_NOTHING,
        dsn,
        environment: process.env.NODE_ENV,
        initialScope: { tags: { program } },
        maxBreadcrumbs: 0,
        release: commit,
        traceLifecycle: 'static',
        tracesSampleRate: TRACES_SAMPLE_RATE,
    };
}
