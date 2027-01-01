import { captureError, logger } from '@minomarkt/observability/logger';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { forgetReadings, keep } from '~/server/keep';

const { forNobody, outsidePage, stored, wait } = vi.hoisted(() => ({
    forNobody: vi.fn((work: () => unknown) => work()),
    outsidePage: vi.fn((work: () => unknown) => work()),
    stored: new Map<string, { isOld: boolean; value: unknown }>(),
    wait: vi.fn(),
}));

vi.mock('@minomarkt/observability/caller', () => ({ forNobody }));
vi.mock('@minomarkt/observability/logger', async (load) => ({
    ...(await load<object>()),
    captureError: vi.fn(),
}));
vi.mock('node:timers/promises', () => ({ setTimeout: wait }));
vi.mock('~/lib/present-moment', () => ({ presentMoment: () => Date.now() }));
vi.mock('~/server/outside-page', () => ({ outsidePage }));
vi.mock('next/cache', () => ({
    unstable_cache:
        (read: () => Promise<unknown>, name: string[]) => async () => {
            const key = name.join('|');
            const known = stored.get(key);
            if (known === undefined) {
                const value = await read();
                stored.set(key, { isOld: false, value });
                return value;
            }
            if (known.isOld) {
                read()
                    .then((value) => stored.set(key, { isOld: false, value }))
                    .catch(() => undefined);
            }
            return known.value;
        },
}));

const MENU = { name: ['shop', 'menu'], seconds: 60 } as const;

const read = vi.fn<() => Promise<string>>();

function letTimePass(seconds: number): void {
    vi.advanceTimersByTime(seconds * 1000);
    for (const [key, { value }] of stored) {
        stored.set(key, { isOld: seconds >= 60, value });
    }
}

function makeSamePageAgain(): void {
    for (const [key, { value }] of stored) {
        stored.set(key, { isOld: false, value });
    }
    read.mockClear();
    wait.mockClear();
}

function expectReport(): void {
    expect(outsidePage).toHaveBeenCalledBefore(vi.mocked(captureError));
    expect(captureError).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
            cause: expect.any(TypeError) as unknown,
            message: 'What is kept of shop was not renewed',
        }),
        { tag: 'kept' },
    );
}

beforeEach(async () => {
    vi.useFakeTimers({ now: Date.parse('2027-01-09T21:00:00Z') });
    vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    vi.mocked(captureError).mockClear();
    stored.clear();
    forgetReadings();
    forNobody.mockClear();
    outsidePage.mockClear();
    wait.mockReset().mockReturnValue(new Promise(() => undefined));
    read.mockReset().mockResolvedValueOnce('evening');
    await keep(MENU, read);
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('what the site keeps', () => {
    it('is read for everybody, so in the name of nobody', async () => {
        read.mockClear();
        forNobody.mockReturnValueOnce(Promise.resolve('not started here'));
        await expect(keep(MENU, read)).resolves.toBe('not started here');
        expect(read).not.toHaveBeenCalled();
    });

    it('is given without asking within its time', async () => {
        letTimePass(59);
        await expect(keep(MENU, read)).resolves.toBe('evening');
        expect(read).toHaveBeenCalledTimes(1);
    });

    it('is opened once for all visitors, and nobody can change it', async () => {
        const menu = { ...MENU, name: ['shop', 'menu in Dutch'] } as const;
        const readMenu = () =>
            Promise.resolve({ dishes: [{ cents: 950, name: 'Salami' }] });
        const first = await keep(menu, readMenu);
        expect(first).toEqual(await readMenu());
        expect(await keep(menu, readMenu)).toBe(first);
        expect(() => first.dishes.push({ cents: 1, name: 'Kaas' })).toThrow(
            TypeError,
        );
        expect(() =>
            Object.assign(first.dishes[0] ?? {}, { cents: 1 }),
        ).toThrow(TypeError);
    });

    it('is opened anew as soon as another answer is kept', async () => {
        const first = await keep(MENU, read);
        letTimePass(61);
        read.mockResolvedValue('night');
        await keep(MENU, read);
        await vi.advanceTimersByTimeAsync(0);
        expect(first).toBe('evening');
        await expect(keep(MENU, read)).resolves.toBe('night');
    });

    it('is given at once after its time, and is new the next time', async () => {
        letTimePass(61);
        const slow = Promise.withResolvers<string>();
        read.mockReturnValue(slow.promise);
        await expect(keep(MENU, read)).resolves.toBe('evening');
        expect(read).toHaveBeenCalledTimes(2);
        expect(wait).not.toHaveBeenCalled();
        slow.resolve('later');
        await vi.advanceTimersByTimeAsync(0);
        await expect(keep(MENU, read)).resolves.toBe('later');
    });

    it('names a fault when it was made old before its time', async () => {
        for (const [key, { value }] of stored) {
            stored.set(key, { isOld: true, value });
        }
        read.mockRejectedValue(new TypeError('fetch failed'));
        await expect(keep(MENU, read)).resolves.toBe('evening');
        await vi.advanceTimersByTimeAsync(0);
        expectReport();
    });

    it('stays after its time when its source gives no answer', async () => {
        letTimePass(3599);
        read.mockRejectedValue(new TypeError('fetch failed'));
        await expect(keep(MENU, read)).resolves.toBe('evening');
        await vi.advanceTimersByTimeAsync(0);
        expectReport();
    });

    it('is never older than an hour, also after a quiet night', async () => {
        letTimePass(12 * 60 * 60);
        read.mockResolvedValue('morning');
        await expect(keep(MENU, read)).resolves.toBe('morning');
        expect(read).toHaveBeenCalledTimes(2);
        await expect(keep(MENU, read)).resolves.toBe('morning');
        expect(read).toHaveBeenCalledTimes(2);
    });

    it('is read by itself when Next.js does not renew it yet', async () => {
        vi.setSystemTime(Date.now() + 3_600_000);
        read.mockResolvedValue('newer');
        await expect(keep(MENU, read)).resolves.toBe('newer');
        expect(read).toHaveBeenCalledTimes(2);
    });

    it('stays after an hour when its source gives no answer', async () => {
        letTimePass(3600);
        read.mockRejectedValue(new TypeError('fetch failed'));
        await expect(keep(MENU, read)).resolves.toBe('evening');
        expectReport();
    });

    it('is only a line in the log when its source reports itself', async () => {
        letTimePass(3600);
        read.mockRejectedValue(new TypeError('fetch failed'));
        await keep({ ...MENU, isReported: true }, read);
        expect(captureError).not.toHaveBeenCalled();
        expect(logger.error).toHaveBeenCalledOnce();
    });

    it('stays when its source is too slow, and is new the next time', async () => {
        letTimePass(3600);
        const slow = Promise.withResolvers<string>();
        read.mockReturnValue(slow.promise);
        wait.mockImplementation((_ms: number, kept: unknown) =>
            Promise.resolve(kept),
        );
        await expect(keep(MENU, read)).resolves.toBe('evening');
        slow.resolve('late');
        await vi.advanceTimersByTimeAsync(0);
        letTimePass(1);
        await expect(keep(MENU, read)).resolves.toBe('late');
    });

    it('ends within an hour when its source says that it is gone', async () => {
        letTimePass(3600);
        const gone = new Error('Gone');
        read.mockRejectedValue(gone);
        await expect(
            keep({ ...MENU, endsKeeping: (error) => error === gone }, read),
        ).rejects.toBe(gone);
    });

    it('is renewed once for all visitors who come at the same moment', async () => {
        letTimePass(61);
        const slow = Promise.withResolvers<string>();
        read.mockReturnValue(slow.promise);
        const visitors = Array.from({ length: 20 }, () => keep(MENU, read));
        await expect(Promise.all(visitors)).resolves.toEqual(
            visitors.map(() => 'evening'),
        );
        expect(read).toHaveBeenCalledTimes(2);
    });

    it('is read once for all visitors when nothing was kept', async () => {
        const settings = { ...MENU, name: ['shop', 'settings'] } as const;
        read.mockResolvedValue('open');
        await expect(
            Promise.all([keep(settings, read), keep(settings, read)]),
        ).resolves.toEqual(['open', 'open']);
        expect(read).toHaveBeenCalledTimes(2);
    });

    it('gives a source that failed five seconds of rest', async () => {
        letTimePass(61);
        read.mockRejectedValue(new TypeError('fetch failed'));
        await keep(MENU, read);
        await vi.advanceTimersByTimeAsync(4999);
        await keep(MENU, read);
        expect(read).toHaveBeenCalledTimes(2);
        await vi.advanceTimersByTimeAsync(1);
        await keep(MENU, read);
        expect(read).toHaveBeenCalledTimes(3);
        expect(captureError).toHaveBeenCalledTimes(2);
    });

    it('is asked anew after a change, also while it was being read', async () => {
        letTimePass(61);
        read.mockReturnValue(new Promise(() => undefined));
        await keep(MENU, read);
        forgetReadings();
        await keep(MENU, read);
        expect(read).toHaveBeenCalledTimes(3);
    });

    it('asks a silent source once for both rounds of one page', async () => {
        letTimePass(3600);
        read.mockRejectedValue(new TypeError('fetch failed'));
        await keep(MENU, read);
        makeSamePageAgain();
        await expect(keep(MENU, read)).resolves.toBe('evening');
        expect(read).not.toHaveBeenCalled();
        expect(wait).not.toHaveBeenCalled();
        expectReport();
    });

    it('stays gone in the second round of one page', async () => {
        letTimePass(3600);
        const gone = new Error('Gone');
        const keeping = {
            ...MENU,
            endsKeeping: (error: unknown) => error === gone,
        };
        read.mockRejectedValue(gone);
        await expect(keep(keeping, read)).rejects.toBe(gone);
        makeSamePageAgain();
        await expect(keep(keeping, read)).rejects.toBe(gone);
        expect(read).not.toHaveBeenCalled();
    });

    it('asks again at the next page after a silent source', async () => {
        letTimePass(3600);
        read.mockRejectedValue(new TypeError('fetch failed'));
        await keep(MENU, read);
        letTimePass(60);
        read.mockResolvedValue('back');
        await expect(keep(MENU, read)).resolves.toBe('back');
    });

    it('gives the fault when nothing was kept', async () => {
        read.mockRejectedValue(new Error('No answer'));
        await expect(
            keep({ ...MENU, name: ['shop', 'settings'] }, read),
        ).rejects.toThrow('No answer');
    });
});
