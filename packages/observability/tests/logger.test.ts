import { Writable } from 'node:stream';

import { captureException } from '@sentry/core';
import type pino from 'pino';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { captureError, captureRepeated, logger } from '../src/logger.ts';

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
        tags: { tag: 'job' },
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
    captureRepeated(new Error('The menu is away'), { tag: 'kept' });
    expect(readClock).not.toHaveBeenCalled();
    expect(lines).toHaveLength(2);
    expect(JSON.parse(lines[0] ?? '')).toMatchObject({
        time: expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/) as unknown,
    });
});

it('reports a fault that comes back once in ten minutes', () => {
    vi.useFakeTimers({ now: new Date('2027-01-09T12:00:00Z') });
    const fail = (text: string) =>
        captureRepeated(new Error(text), { tag: 'shop' });
    fail('Medusa is away');
    fail('Medusa is away');
    vi.advanceTimersByTime(599_999);
    fail('Medusa is away');
    expect(captureException).toHaveBeenCalledTimes(1);
    expect(lines).toHaveLength(3);
    fail('The list is gone');
    expect(captureException).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1);
    fail('Medusa is away');
    expect(captureException).toHaveBeenCalledTimes(3);
    expect(captureException).toHaveBeenLastCalledWith(
        expect.objectContaining({ message: 'Medusa is away' }),
        { tags: { tag: 'shop' } },
    );
});
