import { Writable } from 'node:stream';

import { captureException } from '@sentry/core';
import type pino from 'pino';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { captureError, logger } from '../src/logger.ts';

const lines = vi.hoisted((): string[] => []);

vi.mock('@sentry/core', () => ({ captureException: vi.fn() }));
vi.mock('pino', async (load) => {
    const original = await load<{ default: typeof pino }>();
    const sink = new Writable({
        write: (line, _encoding, done) => {
            lines.push(String(line));
            done();
        },
    });
    return {
        default: (options: pino.LoggerOptions) =>
            original.default(options, sink),
    };
});

const SECRETS = [
    'noor',
    'Verzonnenstraat',
    '0612345678',
    'inventedKey0123456789abcdef',
];
const [NAME, STREET, PHONE, KEY] = SECRETS;

function expectNothingPrivate(): void {
    for (const secret of SECRETS) {
        expect(lines.join('')).not.toContain(secret);
    }
}

beforeEach(() => {
    lines.length = 0;
    vi.mocked(captureException).mockClear();
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

it('says what went wrong when the cause is no real error', () => {
    captureError(
        new Error('A step stopped', { cause: { message: 'No connection' } }),
    );
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({
        err: { cause: { message: 'No connection', type: 'object' } },
    });
});

it('writes one line with the place, the tag and the kind of error', () => {
    const error = new TypeError('The payment did not start');
    captureError(error, { fields: { job: 'payments' }, tag: 'job' });
    expect(lines).toHaveLength(1);
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({
        err: {
            message: 'The payment did not start',
            stack: expect.stringContaining('logger.test.ts') as unknown,
            type: 'TypeError',
        },
        job: 'payments',
        level: 'error',
        msg: '[job] The payment did not start',
    });
    expect(captureException).toHaveBeenCalledExactlyOnceWith(error, {
        tags: { tag: 'job', times: 1 },
    });
});

it('writes nothing private of an error, its causes and its fields', () => {
    const cause = new Error(`No ${NAME}@example.test in ${STREET} 12`);
    const error = new Error(`Call ${PHONE}`, { cause });
    captureError(error, {
        fields: { name: NAME, note: `Token ${KEY}`, phone: PHONE },
        tag: 'proof',
    });
    logger.error('It stopped', error);
    logger.error(`At https://shop.example.test/?key=${KEY}`);
    captureError(`Call ${PHONE}`);
    expect(lines).toHaveLength(4);
    expectNothingPrivate();
});

it('names a page of the site, and hides what a person can choose', () => {
    captureError(
        new Error('No https://shop.example.test/en/dish/noor?a=1 here'),
    );
    expect(lines.join('')).toContain('No /en/dish/* here');
});

it('takes no words of an error for a place in the code', () => {
    const words = `Failed for\n    at ${NAME} (${STREET}:12:3)\nat ${KEY}:1:2`;
    const cause = new Error(words);
    const repeated = new Error(words, { cause });
    repeated.stack = `${repeated.stack ?? ''}\n\n    at ${NAME} (${STREET}:12:3)\nat ${KEY}:1:2`;
    const changed = new Error(`Failed\n    at ${NAME} of ${STREET}`);
    changed.message = 'Failed';
    captureError(repeated, { tag: 'proof' });
    captureError(changed, { tag: 'proof' });
    const places = [...lines.join('').matchAll(/"stack":"(.*?)"/g)].map(
        ([, place]) => place,
    );
    expect(places).toHaveLength(2);
    for (const place of places) {
        expect(place).toContain('logger.test.ts');
        expect(place).not.toContain(NAME);
        expect(place).not.toContain(STREET);
        expect(place).not.toContain(KEY);
    }
});

it('never writes the values of a problem', () => {
    const values = { name: NAME, street: STREET };
    const problem = Object.assign(new Error(JSON.stringify(values)), {
        code: 'shop:busy',
    });
    captureError(problem);
    expect(lines.join('')).toContain('shop:busy');
    expectNothingPrivate();
});

it('leaves Sentry alone for a line without a report', () => {
    logger.error('Medusa gave no good answer to GET /store: phone: too_big');
    expect(lines.join('')).toContain('phone: too_big');
    expect(captureException).not.toHaveBeenCalled();
});

it('never asks the clock that stops a page from being kept', () => {
    const readClock = vi.spyOn(Date, 'now');
    logger.error('The menu was not renewed');
    captureError(new Error('The menu is away'), { tag: 'kept' });
    expect(readClock).not.toHaveBeenCalled();
    expect(lines).toHaveLength(2);
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({
        time: expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/) as unknown,
    });
});

it('reports a fault that comes back once, and later how often it came', () => {
    vi.useFakeTimers();
    const told = () =>
        vi
            .mocked(captureException)
            .mock.calls.map(([error, context]) => [String(error), context]);
    const tags = { tag: 'shop', times: 1 };
    for (const text of ['Away', 'Away', 'Away', 'Gone']) {
        captureError(new Error(text), { tag: 'shop' });
    }
    expect(lines).toHaveLength(4);
    expect(told()).toEqual([
        ['Error: Away', { tags }],
        ['Error: Gone', { tags }],
    ]);
    vi.advanceTimersByTime(600_000);
    expect(told().at(-1)).toEqual([
        'Error: Away',
        { tags: { ...tags, times: 2 } },
    ]);
    expect(captureException).toHaveBeenCalledTimes(3);
    vi.runAllTimers();
});
