import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const ADDRESS = 'http://telemetry.example.test:4318';
const EVERY_MS = 60_000;

interface Point {
    readonly attributes: Readonly<Record<string, unknown>>;
    readonly value: unknown;
}

const sent = vi.hoisted(
    (): { points: Map<string, readonly Point[]>; url: string } => ({
        points: new Map(),
        url: '',
    }),
);

vi.mock('@opentelemetry/exporter-metrics-otlp-http', () => ({
    OTLPMetricExporter: class {
        constructor({ url }: { url: string }) {
            sent.url = url;
        }

        export(
            batch: {
                scopeMetrics: {
                    metrics: {
                        dataPoints: Point[];
                        descriptor: { name: string };
                    }[];
                }[];
            },
            done: (result: { code: number }) => void,
        ): void {
            for (const { metrics } of batch.scopeMetrics) {
                for (const { dataPoints, descriptor } of metrics) {
                    sent.points.set(descriptor.name, dataPoints);
                }
            }
            done({ code: 0 });
        }

        async forceFlush(): Promise<void> {
            sent.points.clear();
        }

        async shutdown(): Promise<void> {
            sent.points.clear();
        }
    },
}));

beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    sent.points.clear();
    sent.url = '';
    Reflect.deleteProperty(globalThis, Symbol.for('minomarkt.figures'));
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
});

it('does nothing without an address', async () => {
    const figures = await import('../src/figures.ts');
    await figures.startFigures('web');
    figures.noteJob('messages', 'done', 1);
    figures.setFigure(figures.Figure.Orders, 3);
    await vi.advanceTimersByTimeAsync(EVERY_MS);
    expect(figures.hasFigures()).toBe(false);
    expect(sent.url).toBe('');
});

it('sends what was noted every minute', async () => {
    vi.stubEnv('TELEMETRY_URL', ADDRESS);
    const figures = await import('../src/figures.ts');
    await figures.startFigures('worker');
    figures.setFigure(figures.Figure.Orders, 2, { state: 'received' });
    figures.setFigure(figures.Figure.Orders, 3, { state: 'received' });
    figures.noteJob('messages', 'done', 1.5);
    figures.watchPool(() => ({ free: 1, used: 4, waiting: 2 }));
    await vi.advanceTimersByTimeAsync(EVERY_MS);
    expect(sent.url).toBe(`${ADDRESS}/v1/metrics`);
    expect(sent.points.get('shop.orders.today')).toMatchObject([
        { attributes: { state: 'received' }, value: 3 },
    ]);
    expect(sent.points.get('shop.job.duration')).toMatchObject([
        { attributes: { outcome: 'done', task: 'messages' } },
    ]);
    expect(
        sent.points
            .get('db.client.connection.count')
            ?.map(({ value }) => value),
    ).toEqual([4, 1]);
    expect(sent.points.has('process.uptime')).toBe(true);
});

it('is one list for every copy of the code in a program', async () => {
    vi.stubEnv('TELEMETRY_URL', ADDRESS);
    const first = await import('../src/figures.ts');
    await first.startFigures('web');
    vi.resetModules();
    const second = await import('../src/figures.ts');
    expect(second).not.toBe(first);
    expect(second.hasFigures()).toBe(true);
});
