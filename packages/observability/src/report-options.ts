import type { BunOptions, ExhaustiveDataCollection } from '@sentry/bun';

import { cleanReport, cleanSpan } from './clean.ts';

export const SENTRY_TUNNEL = { path: '/monitoring' } as const;

const TRACES_SAMPLE_RATE = 0.1;

export type Integration = Extract<
    BunOptions['integrations'],
    readonly unknown[]
>[number];

export type ReportOptions = Pick<
    BunOptions,
    | 'beforeBreadcrumb'
    | 'beforeSend'
    | 'beforeSendLog'
    | 'beforeSendMetric'
    | 'beforeSendSpan'
    | 'dataCollection'
    | 'dsn'
    | 'environment'
    | 'initialScope'
    | 'integrations'
    | 'maxBreadcrumbs'
    | 'release'
    | 'tracesSampleRate'
>;

interface ReportParts {
    readonly commit: string | undefined;
    readonly dsn: string;
    readonly integrations?: readonly Integration[] | undefined;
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

const TRACE_WITHOUT_ADDRESS: Integration = {
    name: 'TraceWithoutAddress',
    setup: (client) => {
        client.on('createDsc', (trace) => {
            delete trace.transaction;
        });
    },
};

export function makeReportOptions({
    commit,
    dsn,
    integrations = [],
    program,
}: ReportParts): ReportOptions {
    return {
        beforeBreadcrumb: () => null,
        beforeSend: (event, hint) => {
            hint.attachments = [];
            return cleanReport(event);
        },
        beforeSendLog: () => null,
        beforeSendMetric: () => null,
        beforeSendSpan: cleanSpan,
        dataCollection: COLLECT_NOTHING,
        dsn,
        environment: process.env.NODE_ENV,
        initialScope: { attributes: { program }, tags: { program } },
        integrations: [TRACE_WITHOUT_ADDRESS, ...integrations],
        maxBreadcrumbs: 0,
        release: commit,
        tracesSampleRate: TRACES_SAMPLE_RATE,
    };
}
