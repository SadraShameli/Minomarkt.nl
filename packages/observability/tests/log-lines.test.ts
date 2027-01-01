import { startLogLines } from '@minomarkt/observability/log-lines';
import { logger } from '@minomarkt/observability/logger';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const ask = vi.fn<typeof fetch>();

function makeOutput() {
    const write = vi.fn();
    return { error: write, info: write, log: write, warn: write, write };
}

function sent(): { body: { stringValue: string }; severityText: string }[] {
    return ask.mock.calls.flatMap(([, options]) => {
        const text = options?.body;
        const body = JSON.parse(typeof text === 'string' ? text : '') as {
            resourceLogs: {
                scopeLogs: { logRecords: ReturnType<typeof sent> }[];
            }[];
        };
        return body.resourceLogs.flatMap(({ scopeLogs }) =>
            scopeLogs.flatMap(({ logRecords }) => logRecords),
        );
    });
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv('TELEMETRY_URL', 'http://telemetry.example.test:4318');
    vi.stubGlobal('fetch', ask);
    ask.mockReset().mockImplementation(async () => new Response());
});

afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
});

it('sends the lines of the console, a stream and the logger', async () => {
    const output = makeOutput();
    const stream = { write: vi.fn((_text: string) => true) };
    startLogLines('web', output, [stream]);
    output.warn('The cache is %s', 'full');
    stream.write('error:   The job messages failed\n');
    logger.error('[app] No answer');
    await vi.advanceTimersByTimeAsync(5000);
    expect(
        sent().map(({ body, severityText }) => [
            severityText,
            body.stringValue,
        ]),
    ).toEqual([
        ['warn', 'The cache is full'],
        ['error', 'error:   The job messages failed'],
        ['error', '[app] No answer'],
    ]);
    expect(output.write).toHaveBeenCalledWith('The cache is %s', 'full');
});

it('reads the message out of the lines that Medusa writes as JSON', async () => {
    const stream = { write: vi.fn((_text: string) => true) };
    startLogLines('medusa', makeOutput(), [stream]);
    stream.write('{"level":"warn","message":"The lock was not free"}\n');
    stream.write('{"level":"http","message":"GET /store/shop/menu 200"}\n');
    await vi.advanceTimersByTimeAsync(5000);
    expect(
        sent().map(({ body, severityText }) => [
            severityText,
            body.stringValue,
        ]),
    ).toEqual([['warn', 'The lock was not free']]);
});

it('keeps nothing of a person', async () => {
    const output = makeOutput();
    startLogLines('medusa', output, []);
    output.log(
        'Mail to anna@example.test, 06 00000012, from 192.0.2.7 for Anna Voorbeeld',
    );
    await vi.advanceTimersByTimeAsync(5000);
    expect(JSON.stringify(sent())).not.toMatch(
        /anna|00000012|192\.0\.2\.7|Voorbeeld/iu,
    );
});

it('leaves lines out when there are too many, and says how many', async () => {
    const output = makeOutput();
    startLogLines('worker', output, []);
    for (let line = 0; line < 510; line += 1) {
        output.log('again');
    }
    await vi.advanceTimersByTimeAsync(5000);
    expect(sent()).toHaveLength(501);
    expect(sent().at(-1)?.body.stringValue).toBe('10 lines were left out');
});

it('goes on when nobody listens', async () => {
    const output = makeOutput();
    ask.mockRejectedValueOnce(new Error('away'));
    startLogLines('render', output, []);
    output.log('one');
    await vi.advanceTimersByTimeAsync(5000);
    output.log('two');
    await vi.advanceTimersByTimeAsync(5000);
    expect(ask).toHaveBeenCalledTimes(2);
});

it('changes nothing without an address', () => {
    vi.stubEnv('TELEMETRY_URL', '');
    const output = makeOutput();
    const { log } = output;
    startLogLines('web', output, []);
    expect(output.log).toBe(log);
});
