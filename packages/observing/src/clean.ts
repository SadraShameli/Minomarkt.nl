import type { BunOptions } from '@sentry/bun';

export type ErrorReport = Parameters<NonNullable<BunOptions['beforeSend']>>[0];

export type SpeedReport = Parameters<
    NonNullable<BunOptions['beforeSendTransaction']>
>[0];

type Report = ErrorReport | SpeedReport;
type Failure = NonNullable<NonNullable<Report['exception']>['values']>[number];
type Frame = NonNullable<NonNullable<Failure['stacktrace']>['frames']>[number];
type Span = NonNullable<Report['spans']>[number];

const LONGEST_TEXT = 1000;
const HIDDEN = '*';

const LONGEST_PART = 30;
const VERSION = /^v\d$/;
const PRIVATE_PART = /[\d@%]/;

const KEPT_SPAN_DATA = [
    'db.operation.name',
    'db.system.name',
    'http.request.method',
    'http.response.status_code',
    'sentry.op',
    'sentry.origin',
    'sentry.sample_rate',
] as const;

const PERSONAL_FIELD =
    '(?:(?:first|last|full|customer|voor|achter)?[ _]?na(?:me|am)|address(?:_[12])?|adres|street|straat|city|plaats|postcode|postal_code|phone|telefoon|telefoonnummer|e-?mail|password|wachtwoord|token|secret)';

const HIDDEN_IN_TEXT: readonly (readonly [RegExp, string])[] = [
    [/\b(?:set-)?cookie\b["']?\s*[:=][^\n]*/gi, '[cookie]'],
    [/\bauthorization\b["']?\s*[:=][^\n]*/gi, '[key]'],
    [/\b(?:bearer|basic)\s+[\w.~+/=-]{8,}/gi, '[key]'],
    [
        /\b(?:select\b.+?\bfrom\b|insert\s+into\b|update\s+\S+\s+set\b|delete\s+from\b).*?(?=\s-\s|$)/gis,
        '[question]',
    ],
    [/\)=\([^)]*\)/g, ')=([value])'],
    [/[\w.!#$%&'*+/=?^`{|}~-]+(?:@|%40)[\w-]+(?:\.[\w-]+)+/g, '[email]'],
    [
        new RegExp(
            `\\b(${PERSONAL_FIELD})(["']?\\s*[:=]\\s*)(?:"[^"\\n]*"|'[^'\\n]*'|[^,;}\\n]+)`,
            'gi',
        ),
        '$1$2[hidden]',
    ],
    [/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[ip]'],
    [
        /(?<![\w:])(?=[\da-f:]*\d)(?:[\da-f]{1,4}:){3,7}[\da-f]{0,4}(?![\w:])|(?<![\w:])(?:[\da-f]{1,4}:)+:(?:[\da-f]{1,4}(?::[\da-f]{1,4})*)?(?![\w:])/gi,
        '[ip]',
    ],
    [/\b(?=[\w-]*\d)[\w-]{20,}(?:\.[\w-]+)*/g, '[key]'],
    [/(?:\+|\b)\d(?:[\s().-]{0,2}\d){5,}\b/g, '[number]'],
    [/\b[1-9]\d{3}\s?[A-Z]{2}\b/g, '[postcode]'],
    [
        /\b[\p{L}'-]*(?:straat|laan|weg|plein|kade|gracht|singel|dijk|hof|pad)\s+\d+\s?[a-z]?\b/giu,
        '[address]',
    ],
    [
        /(?<!\p{L})\p{Lu}[\p{Ll}'-]+(?:\s+(?:van|von|de|der|den|het|ten|ter|te|el|al|bin))*\s+\p{Lu}[\p{Ll}'-]+(?:\s+\p{Lu}[\p{Ll}'-]+)*(?!\p{L})/gu,
        '[name]',
    ],
    [/(["'“‘])\p{Lu}[\p{L} .'-]*(["'”’])/gu, '$1[name]$2'],
];

const LINK = /\b[a-z][a-z\d+.-]*:\/\/[^\s"'<>]+/gi;
const PATH_WITH_KEY = /(?<![\w/])\/[^\s"'<>?#]*[?#][^\s"'<>]*/g;
const PATH_IN_PLACE = /(?<!\S)\/\S*/g;

function isPrivatePart(part: string): boolean {
    return (
        part.length > LONGEST_PART ||
        (PRIVATE_PART.test(part) && !VERSION.test(part))
    );
}

export function cleanAddress(address: string): string {
    const path = address
        .replace(/^[a-z][a-z\d+.-]*:\/\/[^/?#]*/i, '')
        .replace(/[?#].*$/s, '');
    const clean = path
        .split('/')
        .map((part) => (isPrivatePart(part) ? HIDDEN : part))
        .join('/');
    return clean === '' ? '/' : clean;
}

function withoutSecrets(address: string): string {
    return address
        .replace(/^([a-z][a-z\d+.-]*:\/\/)[^/?#@]*@/i, '$1')
        .replace(/[?#].*$/s, `?${HIDDEN}`);
}

export function cleanLogLine(text: string): string {
    return text
        .replace(LINK, withoutSecrets)
        .replace(PATH_WITH_KEY, withoutSecrets);
}

export function cleanText(text: string): string {
    const withoutLinks = text
        .slice(0, 4 * LONGEST_TEXT)
        .replace(LINK, (link) => cleanAddress(link))
        .replace(PATH_WITH_KEY, (path) => cleanAddress(path));
    return HIDDEN_IN_TEXT.reduce(
        (clean, [pattern, replacement]) => clean.replace(pattern, replacement),
        withoutLinks,
    ).slice(0, LONGEST_TEXT);
}

function cleanPlace(place: string): string {
    return cleanText(place.replace(PATH_IN_PLACE, cleanAddress));
}

function cleanOptional(
    text: string | undefined,
    clean: (text: string) => string,
): string | undefined {
    return text === undefined ? undefined : clean(text);
}

function withoutSearch(file: string): string {
    return file.replace(/[?#].*$/s, '');
}

function cleanDebugMeta({ debug_meta: meta }: Report): Report['debug_meta'] {
    return (
        meta && {
            images: meta.images?.map((image) =>
                image.type === 'sourcemap'
                    ? { ...image, code_file: withoutSearch(image.code_file) }
                    : image,
            ),
        }
    );
}

function cleanFrame(frame: Frame): Frame {
    return {
        abs_path: cleanOptional(frame.abs_path, withoutSearch),
        colno: frame.colno,
        debug_id: frame.debug_id,
        filename: cleanOptional(frame.filename, withoutSearch),
        function: frame.function,
        in_app: frame.in_app,
        lineno: frame.lineno,
        module: frame.module,
        platform: frame.platform,
    };
}

function cleanFailure({
    mechanism,
    stacktrace,
    type,
    value,
}: Failure): Failure {
    return {
        mechanism: mechanism && {
            exception_id: mechanism.exception_id,
            handled: mechanism.handled,
            is_exception_group: mechanism.is_exception_group,
            parent_id: mechanism.parent_id,
            type: mechanism.type,
        },
        stacktrace: stacktrace && {
            frames: stacktrace.frames?.map(cleanFrame),
        },
        type: cleanOptional(type, cleanText),
        value: cleanOptional(value, cleanText),
    };
}

function cleanSpan(span: Span): Span {
    const isQuestion = span.op?.startsWith('db') ?? false;
    return {
        data: Object.fromEntries(
            KEPT_SPAN_DATA.flatMap((name) => {
                const value = span.data[name];
                return value === undefined ? [] : [[name, value]];
            }),
        ),
        description: isQuestion
            ? undefined
            : cleanOptional(span.description, cleanPlace),
        exclusive_time: span.exclusive_time,
        is_segment: span.is_segment,
        op: span.op,
        origin: span.origin,
        parent_span_id: span.parent_span_id,
        segment_id: span.segment_id,
        span_id: span.span_id,
        start_timestamp: span.start_timestamp,
        status: span.status,
        timestamp: span.timestamp,
        trace_id: span.trace_id,
    };
}

function cleanContexts({ contexts }: Report): Report['contexts'] {
    const trace = contexts?.trace;
    const runtime = contexts?.runtime;
    return {
        ...(runtime && {
            runtime: { name: runtime.name, version: runtime.version },
        }),
        ...(trace && {
            trace: {
                op: trace.op,
                origin: trace.origin,
                parent_span_id: trace.parent_span_id,
                span_id: trace.span_id,
                status: trace.status,
                trace_id: trace.trace_id,
            },
        }),
    };
}

function cleanSampling({
    sdkProcessingMetadata,
}: Report): Report['sdkProcessingMetadata'] {
    const sampling = sdkProcessingMetadata?.dynamicSamplingContext;
    return sampling
        ? {
              dynamicSamplingContext: {
                  ...sampling,
                  transaction: cleanOptional(sampling.transaction, cleanPlace),
              },
          }
        : undefined;
}

function cleanUser(
    { user }: Report,
    sendPersonalData: boolean,
): Report['user'] {
    return sendPersonalData && user
        ? { email: user.email, id: user.id }
        : undefined;
}

export function cleanReport(report: Report, sendPersonalData: boolean) {
    const { exception, logentry, request, tags } = report;
    return {
        contexts: cleanContexts(report),
        debug_meta: cleanDebugMeta(report),
        environment: report.environment,
        event_id: report.event_id,
        exception: exception && {
            values: exception.values?.map(cleanFailure),
        },
        fingerprint: report.fingerprint?.map(cleanText),
        level: report.level,
        logentry: logentry && {
            message: cleanOptional(logentry.message, cleanText),
        },
        message: cleanOptional(report.message, cleanText),
        platform: report.platform,
        release: report.release,
        request: request && {
            method: request.method,
            url: cleanOptional(request.url, cleanAddress),
        },
        sdk: report.sdk,
        sdkProcessingMetadata: cleanSampling(report),
        spans: report.spans?.map(cleanSpan),
        start_timestamp: report.start_timestamp,
        tags: tags && { program: tags.program },
        timestamp: report.timestamp,
        transaction: cleanOptional(report.transaction, cleanPlace),
        transaction_info: report.transaction_info,
        user: cleanUser(report, sendPersonalData),
    };
}
