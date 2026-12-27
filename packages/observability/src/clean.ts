import type { BunOptions } from '@sentry/bun';

export type ErrorReport = Parameters<NonNullable<BunOptions['beforeSend']>>[0];

export type SpanReport = Parameters<
    NonNullable<BunOptions['beforeSendSpan']>
>[0];

type Failure = NonNullable<
    NonNullable<ErrorReport['exception']>['values']
>[number];
type Trace = NonNullable<NonNullable<ErrorReport['contexts']>['trace']>;
type Frame = NonNullable<NonNullable<Failure['stacktrace']>['frames']>[number];

const LONGEST_TEXT = 1000;
const HIDDEN = '*';

const LONGEST_PART = 30;
const VERSION = /^v\d$/;
const PRIVATE_PART = /[\d@%]/;

const KEPT_ATTRIBUTES: ReadonlySet<string> = new Set([
    'browser.web_vital.cls.value',
    'browser.web_vital.inp.value',
    'browser.web_vital.lcp.value',
    'db.operation.name',
    'db.system.name',
    'http.request.method',
    'http.response.status_code',
    'program',
    'sentry.environment',
    'sentry.op',
    'sentry.origin',
    'sentry.release',
    'sentry.sample_rate',
    'sentry.sdk.name',
    'sentry.sdk.version',
    'sentry.segment.id',
    'sentry.segment.name.source',
    'sentry.trace_lifecycle',
]);

const PERSONAL_FIELD =
    '(?:(?:first|last|full|customer|voor|achter)?[ _]?na(?:me|am)|address(?:_[12])?|adres|street|straat|city|plaats|postcode|postal_code|phone|telefoon|telefoonnummer|e-?mail|password|wachtwoord|token|secret)';

const PERSONAL_VALUE = new RegExp(
    `\\b(${PERSONAL_FIELD})(["']?\\s*[:=]\\s*)(?:"[^"\\n]*"|'[^'\\n]*'|[^,;}\\n]+)`,
    'gi',
);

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
        .replace(/[?#].*$/s, () => `?${HIDDEN}`);
}

export function cleanLogLine(text: string): string {
    return text
        .replace(LINK, withoutSecrets)
        .replace(PATH_WITH_KEY, withoutSecrets);
}

function hideInText(text: string): string {
    return text
        .replace(/^\s*\{\s*".*$/s, '[values]')
        .replace(/\nparams: .*$/s, '')
        .replaceAll(/\b(?:set-)?cookie\b["']?\s*[:=][^\n]*/gi, '[cookie]')
        .replaceAll(/\bauthorization\b["']?\s*[:=][^\n]*/gi, '[key]')
        .replaceAll(/\b(?:bearer|basic)\s+[\w.~+/=-]{8,}/gi, '[key]')
        .replaceAll(
            /\b(?:select\b.+?\bfrom\b|insert\s+into\b|update\s+\S+\s+set\b|delete\s+from\b).*?(?=\s-\s|$)/gis,
            '[question]',
        )
        .replaceAll(/\)=\([^)]*\)/g, ')=([value])')
        .replaceAll(
            /[\w.!#$%&'*+/=?^`{|}~-]+(?:@|%40)[\w-]+(?:\.[\w-]+)+/g,
            '[email]',
        )
        .replaceAll(PERSONAL_VALUE, '$1$2[hidden]')
        .replaceAll(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[ip]')
        .replaceAll(
            /(?<![\w:])(?=[\da-f:]*\d)(?:[\da-f]{1,4}:){3,7}[\da-f]{0,4}(?![\w:])|(?<![\w:])(?:[\da-f]{1,4}:)+:(?:[\da-f]{1,4}(?::[\da-f]{1,4})*)?(?![\w:])/gi,
            '[ip]',
        )
        .replaceAll(/\b(?=[\w-]*\d)[\w-]{20,}(?:\.[\w-]+)*/g, '[key]')
        .replaceAll(/(?:\+|\b)\d(?:[\s().-]{0,2}\d){5,}\b/g, '[number]')
        .replaceAll(/\b[1-9]\d{3}\s?[A-Z]{2}\b/g, '[postcode]')
        .replaceAll(
            /\b[\p{L}'-]*(?:straat|laan|weg|plein|kade|gracht|singel|dijk|hof|pad)\s+\d+\s?[a-z]?\b/giu,
            '[address]',
        )
        .replaceAll(
            /(?<!\p{L})\p{Lu}[\p{Ll}'-]+(?:\s+(?:van|von|de|der|den|het|ten|ter|te|el|al|bin))*\s+\p{Lu}[\p{Ll}'-]+(?:\s+\p{Lu}[\p{Ll}'-]+)*(?!\p{L})/gu,
            '[name]',
        )
        .replaceAll(/(["'“‘])\p{Lu}[\p{L} .'-]*(["'”’])/gu, '$1[name]$2');
}

export function cleanText(text: string): string {
    const withoutLinks = text
        .slice(0, 4 * LONGEST_TEXT)
        .replace(LINK, (link) => cleanAddress(link))
        .replace(PATH_WITH_KEY, (path) => cleanAddress(path));
    return hideInText(withoutLinks).slice(0, LONGEST_TEXT);
}

function cleanPlace(place: string): string {
    return cleanText(place.replace(PATH_IN_PLACE, cleanAddress));
}

function only<Report extends object, Name extends keyof Report>(
    report: Report,
    names: readonly Name[],
): Pick<Report, Name> {
    const wanted = new Set<PropertyKey>(names);
    const kept = { ...report };
    for (const name of Reflect.ownKeys(kept)) {
        if (!wanted.has(name)) {
            Reflect.deleteProperty(kept, name);
        }
    }
    return kept;
}

function withoutSearch(file: string): string {
    return file.replace(/[?#].*$/s, '');
}

function cleanFrame(frame: Frame): Frame {
    const { abs_path, filename } = frame;
    return {
        ...only(frame, [
            'colno',
            'debug_id',
            'function',
            'in_app',
            'lineno',
            'module',
            'platform',
        ]),
        ...(abs_path && { abs_path: withoutSearch(abs_path) }),
        ...(filename && { filename: withoutSearch(filename) }),
    };
}

function cleanFailure({
    mechanism,
    stacktrace,
    type,
    value,
}: Failure): Failure {
    return {
        ...(mechanism && {
            mechanism: only(mechanism, [
                'exception_id',
                'handled',
                'is_exception_group',
                'parent_id',
                'type',
            ]),
        }),
        ...(stacktrace?.frames && {
            stacktrace: { frames: stacktrace.frames.map(cleanFrame) },
        }),
        ...(type && { type: cleanText(type) }),
        ...(value && { value: cleanText(value) }),
    };
}

export function cleanSpan(span: SpanReport): SpanReport {
    const op = span.attributes['sentry.op'];
    const isQuestion = typeof op === 'string' && op.startsWith('db');
    return {
        ...only(span, [
            'end_timestamp',
            'is_segment',
            'parent_span_id',
            'span_id',
            'start_timestamp',
            'status',
            'trace_id',
        ]),
        attributes: Object.fromEntries(
            Object.entries(span.attributes).filter(([name]) =>
                KEPT_ATTRIBUTES.has(name),
            ),
        ),
        name: isQuestion ? op : cleanPlace(span.name),
    };
}

function cleanTrace({
    op,
    origin,
    parent_span_id,
    span_id,
    status,
    trace_id,
}: Trace): Trace {
    return {
        ...(op && { op }),
        ...(origin && { origin }),
        ...(parent_span_id && { parent_span_id }),
        ...(status && { status }),
        span_id,
        trace_id,
    };
}

function cleanContexts({
    contexts = {},
}: ErrorReport): NonNullable<ErrorReport['contexts']> {
    const { runtime, trace } = contexts;
    return {
        ...(runtime && { runtime: only(runtime, ['name', 'version']) }),
        ...(trace && { trace: cleanTrace(trace) }),
    };
}

function cleanSampling({ sdkProcessingMetadata }: ErrorReport) {
    const sampling = sdkProcessingMetadata?.dynamicSamplingContext;
    if (!sampling) {
        return {};
    }
    const dynamicSamplingContext = { ...sampling };
    delete dynamicSamplingContext.transaction;
    return { sdkProcessingMetadata: { dynamicSamplingContext } };
}

export function cleanReport(report: ErrorReport): ErrorReport {
    const {
        debug_meta: meta,
        exception,
        fingerprint,
        logentry,
        message,
        request,
        tags,
        transaction,
    } = report;
    return {
        ...only(report, [
            'environment',
            'event_id',
            'level',
            'platform',
            'release',
            'sdk',
            'timestamp',
        ]),
        ...cleanSampling(report),
        contexts: cleanContexts(report),
        ...(meta?.images && {
            debug_meta: {
                images: meta.images.map((image) =>
                    image.type === 'sourcemap'
                        ? {
                              ...image,
                              code_file: withoutSearch(image.code_file),
                          }
                        : image,
                ),
            },
        }),
        ...(exception?.values && {
            exception: { values: exception.values.map(cleanFailure) },
        }),
        ...(fingerprint && { fingerprint: fingerprint.map(cleanText) }),
        ...(logentry?.message && {
            logentry: { message: cleanText(logentry.message) },
        }),
        ...(message && { message: cleanText(message) }),
        ...(request && {
            request: {
                ...only(request, ['method']),
                ...(request.url && { url: cleanAddress(request.url) }),
            },
        }),
        ...(tags && { tags: { program: tags.program, tag: tags.tag } }),
        ...(transaction && { transaction: cleanPlace(transaction) }),
        type: undefined,
    };
}
