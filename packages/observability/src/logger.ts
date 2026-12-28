import pino from 'pino';

import { CHOICES } from './choices.ts';
import { tellOnce } from './repeats.ts';
import { cleanLogLine, cleanText, placesOf } from './scrub.ts';
import { captureException } from './sentry-core.ts';

const DEEPEST_CAUSE = 4;
const MARK = /^[\w:]{2,40}$/;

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

function cleanWords(text: string): string {
    return cleanText(text, CHOICES.addressWords);
}

function saysMessage(error: unknown): error is { readonly message: string } {
    return (
        typeof error === 'object' &&
        error !== null &&
        'message' in error &&
        typeof error.message === 'string'
    );
}

function messageOf(error: unknown): string {
    return cleanWords(saysMessage(error) ? error.message : String(error));
}

function codeOf(error: Error): string | undefined {
    const code = 'code' in error ? String(error.code) : '';
    return MARK.test(code) ? code : undefined;
}

function stackOf(error: Error): string {
    const places = placesOf(error).map((line) => line.trim());
    return cleanLogLine(places.join('\n'));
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
        ...(depth === 0 && { stack: stackOf(error) }),
        type: cleanWords(error.name),
    };
}

function cleanFields(fields: Fields): Fields {
    return Object.fromEntries(
        Object.entries(fields).map(([name, value]) => [
            name,
            typeof value === 'string' ? cleanWords(value) : value,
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
