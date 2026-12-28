import { ProblemCode } from '@minomarkt/shared/problems';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    readOrderingForVisitor,
    startTestOrder,
} from '~/features/pickup-status/order-pass';

const { checkOrderPass, kept, readCurrentStatus } = vi.hoisted(() => ({
    checkOrderPass: vi.fn(),
    kept: new Map<string, { readonly value: string }>(),
    readCurrentStatus: vi.fn(),
}));

vi.mock('~/server/shop', () => ({ checkOrderPass, readCurrentStatus }));
vi.mock('~/server/content/page-links', () => ({
    readPageLinks: () => Promise.resolve({ order: null }),
}));
vi.mock('next/headers', () => ({
    cookies: () =>
        Promise.resolve({
            get: (name: string) => kept.get(name),
            has: (name: string) => kept.has(name),
            set: (cookie: { readonly name: string; readonly value: string }) =>
                kept.set(cookie.name, cookie),
        }),
}));

const COOKIE = '__Host-mino_order_pass';
const CODE = 'invented-code-of-this-test';
const UNTIL = '2027-01-13T13:00:00.000Z';
const BUSY = { code: ProblemCode.Busy, values: {} };

function press(code: string | null = CODE) {
    const form = new FormData();
    if (code !== null) {
        form.set('code', code);
    }
    return startTestOrder(null, form);
}

beforeEach(() => {
    kept.clear();
    checkOrderPass.mockResolvedValue({ until: UNTIL, works: true });
    readCurrentStatus.mockResolvedValue({ orderingOn: true });
});

afterEach(() => {
    vi.resetAllMocks();
});

describe('startTestOrder', () => {
    it('keeps a good code for the time that is left', async () => {
        expect(await press()).toEqual({ next: '/producten/' });
        expect(kept.get(COOKIE)).toMatchObject({
            expires: new Date(UNTIL),
            httpOnly: true,
            secure: true,
            value: CODE,
        });
    });

    it.each([
        ['old, used or wrong', CODE],
        ['missing', null],
    ])('says off and keeps nothing when the code is %s', async (_why, code) => {
        checkOrderPass.mockResolvedValue({ works: false });
        expect(await press(code)).toEqual({ isOff: true, next: null });
        expect(kept.size).toBe(0);
    });

    it('does not call an unknown answer a wrong code', async () => {
        checkOrderPass.mockResolvedValue(BUSY);
        expect(await press()).toEqual({ isOff: false, next: null });
        expect(kept.size).toBe(0);
    });
});

describe('readOrderingForVisitor', () => {
    it('answers no at once without the cookie', async () => {
        expect(await readOrderingForVisitor()).toBe(false);
        expect(readCurrentStatus).not.toHaveBeenCalled();
    });

    it('asks the shop with the code of the cookie', async () => {
        await press();
        expect(await readOrderingForVisitor()).toBe(true);
        expect(readCurrentStatus).toHaveBeenCalledWith(CODE);
    });

    it.each([{ orderingOn: false }, BUSY])(
        'answers no after %o',
        async (status) => {
            await press();
            readCurrentStatus.mockResolvedValue(status);
            expect(await readOrderingForVisitor()).toBe(false);
        },
    );
});
