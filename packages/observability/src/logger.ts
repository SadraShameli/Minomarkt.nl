import { captureException } from '@sentry/core';
import pino from 'pino';

import { cleanLogLine, cleanText } from './clean.ts';

const DEEPEST_CAUSE = 4;
const MARK = /^[\w:]{2,40}$/;
const FRAME = /^\s*at\s/;
const TOLD_AGAIN_AFTER_MS = 600_000;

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

function timeOfLine(): string {
    const now = new Date(performance.timeOrigin + performance.now());
    return `,"time":"${now.toISOString()}"`;
}

const output = pino({
    base: null,
    formatters: { level: (label) => ({ level: label }) },
    redact: { censor: '[hidden]', paths: HIDDEN_FIELDS },
    serializers: { err: (error: unknown) => describe(error) },
    timestamp: timeOfLine,
});

function messageOf(error: unknown): string {
    return cleanText(error instanceof Error ? error.message : String(error));
}

function codeOf(error: Error): string | undefined {
    const code = 'code' in error ? String(error.code) : '';
    return MARK.test(code) ? code : undefined;
}

function placesOf({ stack = '' }: Error): string {
    return cleanLogLine(
        stack
            .split('\n')
            .filter((line) => FRAME.test(line))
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

function writeError(
    error: unknown,
    { fields = {}, tag }: CaptureContext,
): void {
    output.error(
        { ...cleanFields(fields), err: error },
        `[${tag}] ${messageOf(error)}`,
    );
}

export function captureError(
    error: unknown,
    context: CaptureContext = ANYWHERE,
): void {
    writeError(error, context);
    captureException(error, { tags: { tag: context.tag } });
}

const toldAt = new Map<string, number>();

export function captureRepeated(error: unknown, context: CaptureContext): void {
    const now = performance.now();
    for (const [told, moment] of toldAt) {
        if (now - moment >= TOLD_AGAIN_AFTER_MS) {
            toldAt.delete(told);
        }
    }
    const fault = `${context.tag} ${messageOf(error)}`;
    if (toldAt.has(fault)) {
        writeError(error, context);
        return;
    }
    toldAt.set(fault, now);
    captureError(error, context);
}
