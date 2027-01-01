import { getClient, type StreamedSpanJSON } from '@sentry/core';

import { CHOICES } from './choices.ts';
import { cleanSpan } from './scrub.ts';

const EVERY_MS = 5000;
const LONGEST_SENDING_MS = 5000;
const MOST_WAITING = 2000;
const MICROSECONDS = 1e6;
const OF_SENTRY = 'sentry.';
const KIND_OF_WORK = 'sentry.op';
const SpanKind = { Inside: 1, Server: 2 } as const;
const SpanStatus = { Error: 2, Unset: 0 } as const;

function inNanoseconds(seconds: number): string {
    return `${String(Math.round(seconds * MICROSECONDS))}000`;
}

function valueOf(value: unknown) {
    return typeof value === 'number'
        ? { doubleValue: value }
        : { stringValue: String(value) };
}

export function tracedSpan(span: StreamedSpanJSON) {
    const {
        attributes,
        end_timestamp: end = span.start_timestamp,
        is_segment: isWhole,
        name,
        parent_span_id: parentSpanId,
        span_id: spanId,
        start_timestamp: start,
        status,
        trace_id: traceId,
    } = cleanSpan(span, CHOICES);
    return {
        attributes: Object.entries(attributes)
            .filter(
                ([key]) => key === KIND_OF_WORK || !key.startsWith(OF_SENTRY),
            )
            .map(([key, value]) => ({ key, value: valueOf(value) })),
        endTimeUnixNano: inNanoseconds(end),
        kind: isWhole ? SpanKind.Server : SpanKind.Inside,
        name,
        ...(parentSpanId !== undefined && { parentSpanId }),
        spanId,
        startTimeUnixNano: inNanoseconds(start),
        status: {
            code: status === 'error' ? SpanStatus.Error : SpanStatus.Unset,
        },
        traceId,
    };
}

export function startSiteTraces(program: string): void {
    const { TELEMETRY_URL: server } = process.env;
    const client = getClient();
    if (!server || !client) {
        return;
    }
    const address = new URL('/v1/traces', server);
    const resource = {
        attributes: [{ key: 'service.name', value: valueOf(program) }],
    };
    let waiting: ReturnType<typeof tracedSpan>[] = [];
    client.on('processSpan', (span) => {
        if (waiting.length < MOST_WAITING) {
            waiting.push(tracedSpan(span));
        }
    });
    const send = async (): Promise<void> => {
        if (waiting.length === 0) {
            return;
        }
        const spans = waiting;
        waiting = [];
        const answer = await fetch(address, {
            body: JSON.stringify({
                resourceSpans: [{ resource, scopeSpans: [{ spans }] }],
            }),
            headers: { 'Content-Type': 'application/json' },
            method: 'POST',
            signal: AbortSignal.timeout(LONGEST_SENDING_MS),
        });
        await answer.arrayBuffer();
    };
    setInterval(() => void send().catch(() => null), EVERY_MS).unref();
}
