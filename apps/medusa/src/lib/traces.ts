import { PgInstrumentation } from '@medusajs/framework/opentelemetry/instrumentation-pg';
import {
    BatchSpanProcessor,
    ParentBasedSampler,
    type ReadableSpan,
    type SpanExporter,
    TraceIdRatioBasedSampler,
} from '@medusajs/framework/opentelemetry/sdk-trace';
import { registerOtel } from '@medusajs/medusa';
import { OTLPTraceExporter } from '@opentelemetry/exporter-trace-otlp-http';

const FOLLOWED_SHARE = 0.1;
const LONGEST_SENDING_MS = 5000;
const QUERY_TEXT = 'db.query.text';
const OLD_QUERY_TEXT = 'db.statement';
const LONGEST_QUERY = 2000;
const WITHOUT_PATTERN = /^((?:route handler: )?[A-Z]+) \/.*$/su;
const VALUES = /'(?:[^']|'')*(?:'|$)|\b\d+(?:\.\d+)?\b/gu;

const KEPT: ReadonlySet<string> = new Set([
    'db.namespace',
    'db.operation.name',
    'db.system.name',
    'fetch.relations',
    'fetch.select',
    'http.method',
    'http.route',
    'http.status_code',
    'query.fields',
    'workflow.step.action',
    'workflow.step.type',
]);

export function withoutValues(query: string): string {
    return query.replaceAll(VALUES, '?').slice(0, LONGEST_QUERY);
}

export function cleanName(name: string): string {
    return name.replace(WITHOUT_PATTERN, '$1 ~other');
}

export function cleanSpan(span: ReadableSpan): ReadableSpan {
    const query =
        span.attributes[QUERY_TEXT] ?? span.attributes[OLD_QUERY_TEXT];
    const { code } = span.status;
    return {
        attributes: {
            ...Object.fromEntries(
                Object.entries(span.attributes).filter(([name]) =>
                    KEPT.has(name),
                ),
            ),
            ...(typeof query === 'string' && {
                [QUERY_TEXT]: withoutValues(query),
            }),
        },
        droppedAttributesCount: 0,
        droppedEventsCount: 0,
        droppedLinksCount: 0,
        duration: span.duration,
        ended: span.ended,
        endTime: span.endTime,
        events: [],
        instrumentationScope: span.instrumentationScope,
        kind: span.kind,
        links: [],
        name: cleanName(span.name),
        ...(span.parentSpanContext && {
            parentSpanContext: span.parentSpanContext,
        }),
        resource: span.resource,
        spanContext: () => span.spanContext(),
        startTime: span.startTime,
        status: { code },
    };
}

class CleanExporter implements SpanExporter {
    readonly #exporter: SpanExporter;

    constructor(exporter: SpanExporter) {
        this.#exporter = exporter;
    }

    export(...[spans, done]: Parameters<SpanExporter['export']>): void {
        this.#exporter.export(spans.map(cleanSpan), done);
    }

    shutdown(): Promise<void> {
        return this.#exporter.shutdown();
    }
}

class ProcessorThatNeverWaits extends BatchSpanProcessor {
    override async shutdown(): Promise<void> {
        super.shutdown().catch(() => null);
    }
}

export function startTraces(program: string, server: string): void {
    const exporter = new OTLPTraceExporter({
        timeoutMillis: LONGEST_SENDING_MS,
        url: new URL('/v1/traces', server).href,
    });
    registerOtel({
        autoDetectResources: false,
        instrument: { http: true, query: true, workflows: true },
        instrumentations: [new PgInstrumentation({ requireParentSpan: true })],
        logRecordProcessors: [],
        metricReaders: [],
        sampler: new ParentBasedSampler({
            root: new TraceIdRatioBasedSampler(FOLLOWED_SHARE),
        }),
        serviceName: program,
        spanProcessors: [
            new ProcessorThatNeverWaits({
                exporter: new CleanExporter(exporter),
            }),
        ],
    });
}
