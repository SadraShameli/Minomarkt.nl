import { monitorEventLoopDelay } from 'node:perf_hooks';

import type { Attributes, Gauge, Histogram, Meter } from '@opentelemetry/api';

const EVERY_MS = 60_000;
const LONGEST_SENDING_MS = 5000;
const MOST_SERIES = 400;
const NANOSECONDS = 1e9;
const MICROSECONDS = 1e6;
const SECONDS = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30, 60, 300];

export const Figure = {
    JobAge: 'shop.job.age',
    JobLate: 'shop.job.late',
    MessagesFailed: 'shop.messages.failed',
    MessagesStuck: 'shop.messages.stuck',
    MessagesWaiting: 'shop.messages.waiting',
    Orders: 'shop.orders.today',
    OutsideFailing: 'shop.outside.failing',
    OutsideWaiting: 'shop.outside.waiting',
    Payments: 'shop.payments.today',
    ReadAt: 'shop.figures.read',
} as const;

export type Figure = (typeof Figure)[keyof typeof Figure];

const IN_SECONDS: ReadonlySet<Figure> = new Set([
    Figure.JobAge,
    Figure.MessagesStuck,
    Figure.OutsideFailing,
    Figure.ReadAt,
]);

interface Recorder {
    readonly gauges: Map<Figure, Gauge>;
    readonly jobs: Histogram;
    readonly meter: Meter;
    readonly requests: Histogram;
}

export interface PoolCounts {
    readonly free: number;
    readonly used: number;
    readonly waiting: number;
}

const SHARED = Symbol.for('minomarkt.figures');
const shared: typeof globalThis & { [SHARED]?: Recorder } = globalThis;

function watchProgram(meter: Meter): void {
    const delay = monitorEventLoopDelay({ resolution: 20 });
    delay.enable();
    meter
        .createObservableGauge('nodejs.eventloop.delay.p99', { unit: 's' })
        .addCallback((result) => {
            result.observe(delay.percentile(99) / NANOSECONDS);
            delay.reset();
        });
    meter
        .createObservableGauge('process.memory.usage', { unit: 'By' })
        .addCallback((result) => result.observe(process.memoryUsage.rss()));
    meter
        .createObservableCounter('process.cpu.time', { unit: 's' })
        .addCallback((result) => {
            const { system, user } = process.cpuUsage();
            result.observe((system + user) / MICROSECONDS);
        });
    meter
        .createObservableGauge('process.uptime', { unit: 's' })
        .addCallback((result) => result.observe(process.uptime()));
}

export async function startFigures(program: string): Promise<void> {
    const { TELEMETRY_URL: address } = process.env;
    if (!address) {
        return;
    }
    const [
        { OTLPMetricExporter },
        { resourceFromAttributes },
        { MeterProvider, PeriodicExportingMetricReader },
    ] = await Promise.all([
        import('@opentelemetry/exporter-metrics-otlp-http'),
        import('@opentelemetry/resources'),
        import('@opentelemetry/sdk-metrics'),
    ]);
    const reader = new PeriodicExportingMetricReader({
        exporter: new OTLPMetricExporter({
            timeoutMillis: LONGEST_SENDING_MS,
            url: new URL('/v1/metrics', address).href,
        }),
        exportIntervalMillis: EVERY_MS,
        exportTimeoutMillis: LONGEST_SENDING_MS,
    });
    const meter = new MeterProvider({
        readers: [reader],
        resource: resourceFromAttributes({ 'service.name': program }),
        views: [
            { aggregationCardinalityLimit: MOST_SERIES, instrumentName: '*' },
        ],
    }).getMeter('shop');
    const inSeconds = {
        advice: { explicitBucketBoundaries: SECONDS },
        unit: 's',
    };
    shared[SHARED] = {
        gauges: new Map(),
        jobs: meter.createHistogram('shop.job.duration', inSeconds),
        meter,
        requests: meter.createHistogram(
            'http.server.request.duration',
            inSeconds,
        ),
    };
    watchProgram(meter);
}

export function hasFigures(): boolean {
    return shared[SHARED] !== undefined;
}

export function setFigure(
    figure: Figure,
    value: number,
    about: Attributes = {},
): void {
    const recorder = shared[SHARED];
    if (recorder === undefined) {
        return;
    }
    const gauge =
        recorder.gauges.get(figure) ??
        recorder.meter.createGauge(
            figure,
            IN_SECONDS.has(figure) ? { unit: 's' } : {},
        );
    recorder.gauges.set(figure, gauge);
    gauge.record(value, about);
}

export function noteJob(job: string, outcome: string, seconds: number): void {
    shared[SHARED]?.jobs.record(seconds, { outcome, task: job });
}

export function noteRequest(about: Attributes, seconds: number): void {
    shared[SHARED]?.requests.record(seconds, about);
}

export function watchPool(read: () => PoolCounts): void {
    const meter = shared[SHARED]?.meter;
    meter
        ?.createObservableGauge('db.client.connection.count')
        .addCallback((result) => {
            const { free, used } = read();
            result.observe(used, { state: 'used' });
            result.observe(free, { state: 'idle' });
        });
    meter
        ?.createObservableGauge('db.client.connection.pending_requests')
        .addCallback((result) => result.observe(read().waiting));
}
