import { startSiteTraces } from '@minomarkt/observability/site-traces';
import type { StreamedSpanJSON } from '@sentry/core';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { listeners, state } = vi.hoisted(() => ({
    listeners: [] as ((span: StreamedSpanJSON) => void)[],
    state: { hasClient: true },
}));

vi.mock('@sentry/core', async (load) => ({
    ...(await load<object>()),
    getClient: () =>
        state.hasClient
            ? {
                  on: (_: string, listen: (span: StreamedSpanJSON) => void) =>
                      listeners.push(listen),
              }
            : undefined,
}));

const ask = vi.fn<typeof fetch>();
const SPAN: StreamedSpanJSON = {
    attributes: {
        'client.address': '192.0.2.7',
        'http.request.method': 'GET',
        'http.response.status_code': 200,
        'sentry.origin': 'auto',
        'url.full': 'https://shop.example.test/menu/?mail=anna@example.test',
    },
    end_timestamp: 1_767_225_600.25,
    is_segment: true,
    name: 'GET /menu/anna-voorbeeld',
    span_id: '00f067aa0ba902b7',
    start_timestamp: 1_767_225_600,
    status: 'ok',
    trace_id: '4bf92f3577b34da6a3ce929d0e0e4736',
};

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv('TELEMETRY_URL', 'http://telemetry.example.test:4318');
    vi.stubGlobal('fetch', ask);
    ask.mockReset().mockImplementation(async () => new Response());
    listeners.length = 0;
    state.hasClient = true;
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

it('sends what the error reports follow, without anything of a visitor', async () => {
    startSiteTraces('web');
    listeners[0]?.(SPAN);
    await vi.advanceTimersByTimeAsync(5000);
    expect(ask).toHaveBeenCalledOnce();
    const [address, options] = ask.mock.lastCall ?? [];
    const body = typeof options?.body === 'string' ? options.body : '';
    expect(address).toEqual(
        new URL('http://telemetry.example.test:4318/v1/traces'),
    );
    expect(body).not.toMatch(/sentry|anna|192\.0\.2\.7|shop\.example/u);
    expect(JSON.parse(body)).toMatchObject({
        resourceSpans: [
            {
                scopeSpans: [
                    {
                        spans: [
                            {
                                endTimeUnixNano: '1767225600250000000',
                                kind: 2,
                                startTimeUnixNano: '1767225600000000000',
                                traceId: SPAN.trace_id,
                            },
                        ],
                    },
                ],
            },
        ],
    });
    await vi.advanceTimersByTimeAsync(5000);
    expect(ask).toHaveBeenCalledOnce();
});

it('goes on when nobody listens', async () => {
    ask.mockRejectedValueOnce(new Error('away'));
    startSiteTraces('web');
    listeners[0]?.(SPAN);
    await vi.advanceTimersByTimeAsync(5000);
    listeners[0]?.(SPAN);
    await vi.advanceTimersByTimeAsync(5000);
    expect(ask).toHaveBeenCalledTimes(2);
});

it.each([
    ['address', () => vi.stubEnv('TELEMETRY_URL', '')],
    ['error reports', () => (state.hasClient = false)],
])('does nothing without %s', (_, remove) => {
    remove();
    startSiteTraces('web');
    expect(listeners).toEqual([]);
});
