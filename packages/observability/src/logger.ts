import { captureException } from '@sentry/core';
import pino from 'pino';

import { tellOnce } from './repeats.ts';
import { cleanLogLine, cleanText } from './scrub.ts';

const DEEPEST_CAUSE = 4;
const MARK = /^[\w:]{2,40}$/;
const FRAME = /^at\s.+(?::\d+:\d+|\bnative|<anonymous>)\)?$/;

const HIDDEN_FIELDS = [
    'address',
    'authorization',
    'city',
    'cookie',
    'email',
    'key',
    'name',
    'password',
    'phone',
    'postcode',
    'secret',
    'street',
    'token',
];

type Fields = Readonly<
    Record<string, boolean | null | number | string | undefined>
>;

interface CaptureContext {
    readonly fields?: Fields;
    readonly tag: string;
}

const ANYWHERE: CaptureContext = { tag: 'app' };

interface DescribedError {
    readonly cause?: DescribedError | undefined;
    readonly code?: string | undefined;
    readonly message: string;
    readonly stack?: string;
    readonly type: string;
}

const output = pino({
    base: null,
    formatters: { level: (label) => ({ level: label }) },
    redact: { censor: '[hidden]', paths: HIDDEN_FIELDS },
    serializers: { err: (error: unknown) => describe(error) },
    timestamp: pino.stdTimeFunctions.isoTime,
});

function messageOf(error: unknown): string {
    return cleanText(error instanceof Error ? error.message : String(error));
}

function codeOf(error: Error): string | undefined {
    const code = 'code' in error ? String(error.code) : '';
    return MARK.test(code) ? code : undefined;
}

function linesOf(text: string): string[] {
    return text.split('\n').map((line) => line.trim());
}

function wordsIn(error: unknown, depth = 0): string[] {
    return error instanceof Error && depth <= DEEPEST_CAUSE
        ? [...linesOf(error.message), ...wordsIn(error.cause, depth + 1)]
        : [];
}

function placesOf(error: Error): string {
    const words = new Set(wordsIn(error));
    return cleanLogLine(
        linesOf(error.stack ?? '')
            .filter((line) => FRAME.test(line) && !words.has(line))
            .join('\n'),
    );
}

function describe(error: unknown, depth = 0): DescribedError {
    if (!(error instanceof Error)) {
        return { message: messageOf(error), type: typeof error };
    }
    const hasCause = error.cause !== undefined && depth < DEEPEST_CAUSE;
    return {
        cause: hasCause ? describe(error.cause, depth + 1) : undefined,
        code: codeOf(error),
        message: messageOf(error),
        stack: placesOf(error),
        type: cleanText(error.name),
    };
}

function cleanFields(fields: Fields): Fields {
    return Object.fromEntries(
        Object.entries(fields).map(([name, value]) => [
            name,
            typeof value === 'string' ? cleanText(value) : value,
        ]),
    );
}

export const logger = {
    error: (message: string, error?: unknown): void => {
        output.error({ err: error }, cleanLogLine(message));
    },
};

export function captureError(
    error: unknown,
    { fields = {}, tag }: CaptureContext = ANYWHERE,
): void {
    const line = `[${tag}] ${messageOf(error)}`;
    output.error({ ...cleanFields(fields), err: error }, line);
    tellOnce(error, line, (times) => {
        captureException(error, { tags: { tag, times } });
    });
}
