import { captureError } from '@minomarkt/observability/logger';
import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import {
    OrderSource,
    PayMethod,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { create } from 'content-disposition';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { OwnDataKind } from '~/lib/own-data-kind';
import { forgetReadings } from '~/server/keep';
import { forOwner } from '~/server/owner-of-page';
import {
    addDish,
    askReviewQuestion,
    cancelOrder,
    changeLine,
    changeWayOfPaying,
    checkOrderPass,
    findAddress,
    makeCart,
    orderAgain,
    placeOrder,
    readCart,
    readCurrentStatus,
    readCustomer,
    readCustomerId,
    readCustomerWithAddresses,
    readDishReviews,
    readItemsNow,
    readMenu,
    readMenuNow,
    readMenuWithDraft,
    readOrder,
    readPrivacyFile,
    readReceipt,
    readStatus,
    removeAddress,
    reopenCart,
    retryPayment,
    searchShop,
    settlePayment,
    signInWithPassword,
} from '~/server/shop';

const {
    earlier,
    incoming,
    io,
    isBuilding,
    leavePageOutOfMemory,
    keepAs,
    KEY,
    nameCustomer,
    readHeaders,
    readSession,
    SITE_KEY,
} = vi.hoisted(() => ({
    earlier: [] as unknown[],
    incoming: new Map<string, string>(),
    io: vi.fn(),
    isBuilding: vi.fn(() => false),
    leavePageOutOfMemory: vi.fn(),
    keepAs: vi.fn(),
    KEY: 'pk_invented',
    nameCustomer: vi.fn(),
    readHeaders: vi.fn(),
    readSession: vi.fn(),
    SITE_KEY: 'invented-key-of-this-test-only-1',
}));

vi.mock('@minomarkt/observability/logger', async (load) => ({
    ...(await load<object>()),
    captureError: vi.fn(),
}));
vi.mock('~/environment', () => ({
    environment: {
        MEDUSA_PUBLISHABLE_KEY: KEY,
        MEDUSA_URL: 'http://medusa.example.test:9000',
        SITE_KEY,
    },
    isBuilding,
}));
vi.mock('next/headers', () => ({ headers: readHeaders }));
vi.mock('~/lib/present-moment', () => ({ presentMoment: () => Date.now() }));
vi.mock('~/server/outside-page', () => ({
    outsidePage: (work: () => unknown) => work(),
}));
vi.mock('~/server/name-customer', () => ({ nameCustomer }));
vi.mock('~/server/session', () => ({ readSession }));
vi.mock('~/server/incomplete-page', () => ({
    leavePageOutOfMemory,
}));
vi.mock('next/cache', () => ({
    io,
    unstable_cache: (
        read: () => Promise<unknown>,
        _name: string[],
        keeping: object,
    ) => {
        keepAs(keeping);
        return async () => {
            const [old] = earlier.splice(0);
            if (old === undefined) {
                return read();
            }
            read().catch(() => undefined);
            return old;
        };
    },
}));

const PLACE = 'http://medusa.example.test:9000/store/shop';
const MENU = {
    categories: [],
    dishes: [],
    offers: [],
    packages: [],
    terms: [],
};
const STATUS = {
    daysAhead: 7,
    leadMinutes: 20,
    now: '2027-01-09T12:00:00Z',
    orderingOn: true,
    otherDays: [],
    pickupHours: [],
    reopensAt: null,
    shopHours: [],
    slotMinutes: 15,
};
const KEPT_STATUS = JSON.stringify(STATUS);
const FOUND = { dishIds: ['prod_1'], packageIds: [] };
const ACTION = { key: 'invented-action' };
const SECRET = 'secret-order-key';

const OWN_ORDER = { key: null, number: '1001' };
const PAYMENT = {
    ...ACTION,
    cardToken: null,
    expectedOpenCents: 2500,
    method: PayMethod.Ideal,
};
const ORDER = {
    ...PAYMENT,
    agreedChanges: [],
    expectedTotalCents: 2500,
    measuring: null,
    orderPass: null,
    origin: { detail: '', source: OrderSource.Direct },
    pickup: { day: '2027-01-09', end: '18:15', start: '18:00' },
    pickupConfirmed: true,
    way: WayToPay.Online,
};
const NO_MONEY = {
    baseCents: 0,
    couponCents: 0,
    grossCents: 0,
    netCents: 0,
    packageCents: 0,
    pointsCents: 0,
    vatCents: 0,
};
const EMPTY_CART = {
    amounts: {
        coupons: [],
        depositCents: 0,
        goodsCents: 0,
        lines: [],
        packages: [],
        pointsEarned: 0,
        pointsSpent: 0,
        rates: [],
        total: NO_MONEY,
    },
    changes: [],
    contact: {},
    count: 0,
    coupons: [],
    extras: [],
    firstPickup: null,
    keptUntil: '2027-01-11T12:00:00.000Z',
    lines: [],
    mark: 'mark',
    method: null,
    note: '',
    openOrder: null,
    packages: [],
    pickup: null,
    pickupByShop: false,
    points: null,
    preorder: null,
    problems: [],
    removed: [],
    way: null,
    welcome: { applied: false, remembered: false },
};

const ask =
    vi.fn<
        (
            address: string | URL,
            options?: RequestInit & { readonly body?: string },
        ) => Promise<Response>
    >();

function lastAddress(): string {
    return String(ask.mock.lastCall?.[0]);
}

function lastHeaders(): Headers {
    return new Headers(ask.mock.lastCall?.[1]?.headers);
}

function lastBody(): unknown {
    return JSON.parse(ask.mock.lastCall?.[1]?.body ?? '');
}

beforeEach(() => {
    forgetReadings();
    incoming.clear();
    incoming.set('x-forwarded-for', '192.0.2.7');
    readHeaders.mockResolvedValue(incoming);
    readSession.mockResolvedValue('token-of-customer');
    vi.stubGlobal('fetch', ask);
    vi.mocked(captureError).mockClear();
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    ask.mockReset();
    nameCustomer.mockReset();
    readHeaders.mockReset();
    readSession.mockReset();
});

describe('what everybody may see', () => {
    it('is kept for at most 60 seconds, with both keys', async () => {
        ask.mockResolvedValue(Response.json(MENU));
        await expect(readMenu()).resolves.toEqual(MENU);
        expect(lastAddress()).toBe(`${PLACE}/menu?locale=nl`);
        expect(keepAs).toHaveBeenLastCalledWith({
            revalidate: 60,
            tags: ['menu'],
        });
        expect(lastHeaders().get('x-site-key')).toBe(SITE_KEY);
        expect(lastHeaders().get('x-publishable-api-key')).toBe(KEY);
    });

    it('keeps the reviews of a dish once for all languages', async () => {
        ask.mockResolvedValue(Response.json({ reviews: [] }));
        await expect(readDishReviews('prod_1')).resolves.toEqual({
            reviews: [],
        });
        expect(lastAddress()).toBe(`${PLACE}/reviews?dish=prod_1`);
        expect(keepAs).toHaveBeenLastCalledWith({
            revalidate: 60,
            tags: ['menu'],
        });
    });

    it('holds nothing of a visitor', async () => {
        ask.mockResolvedValue(Response.json(MENU));
        await readMenu();
        expect(readHeaders).not.toHaveBeenCalled();
        expect(readSession).not.toHaveBeenCalled();
        expect(lastHeaders().has('x-visitor-ip')).toBe(false);
        expect(lastHeaders().has('authorization')).toBe(false);
    });

    it('follows the settings and the hours in the status', async () => {
        ask.mockResolvedValue(Response.json(STATUS));
        const now: unknown = expect.any(String);
        await expect(readStatus()).resolves.toEqual({
            ...STATUS,
            now,
        });
        expect(keepAs).toHaveBeenLastCalledWith({
            revalidate: 60,
            tags: ['settings', 'hours'],
        });
    });

    it('is not asked while the site is built, which has no shop', () => {
        isBuilding.mockReturnValueOnce(true);
        io.mockClear().mockReturnValueOnce(new Promise(() => undefined));
        void readStatus();
        expect(io).toHaveBeenCalledOnce();
        expect(ask).not.toHaveBeenCalled();
    });

    it('is shown at once when it is older than 60 seconds', async () => {
        earlier.push({ readAt: Date.now() - 60_000, text: KEPT_STATUS });
        ask.mockReturnValue(new Promise(() => undefined));
        await expect(readStatus()).resolves.toMatchObject({
            orderingOn: true,
        });
    });

    describe('and is older than an hour', () => {
        beforeEach(() => {
            earlier.push({ readAt: Date.now() - 3_600_000, text: KEPT_STATUS });
        });

        it('is asked again before the page is made', async () => {
            const closed = { ...STATUS, orderingOn: false };
            ask.mockResolvedValue(Response.json(closed));
            await expect(readStatus()).resolves.toMatchObject({
                orderingOn: false,
            });
            expect(ask).toHaveBeenCalledTimes(1);
        });

        it('stays when the shop gives no answer', async () => {
            ask.mockRejectedValue(new TypeError('fetch failed'));
            await expect(readStatus()).resolves.toMatchObject({
                orderingOn: true,
            });
        });

        it('names the moment of showing, not the moment of asking', async () => {
            const before = Date.now();
            ask.mockRejectedValue(new TypeError('fetch failed'));
            const status = await readStatus();
            expect(isProblem(status)).toBe(false);
            expect(
                isProblem(status) ? 0 : Date.parse(status.now),
            ).toBeGreaterThanOrEqual(before);
        });

        it('is gone when the shop says so', async () => {
            leavePageOutOfMemory.mockClear();
            ask.mockResolvedValue(new Response(null, { status: 404 }));
            await expect(readStatus()).resolves.toEqual({
                code: ProblemCode.NotFound,
                values: {},
            });
            expect(leavePageOutOfMemory).not.toHaveBeenCalled();
        });
    });

    it('is a refusal when nothing was kept and the shop is silent', async () => {
        leavePageOutOfMemory.mockClear();
        ask.mockRejectedValue(new TypeError('fetch failed'));
        await expect(readMenu()).resolves.toEqual({
            code: ProblemCode.Busy,
            values: {},
        });
        expect(leavePageOutOfMemory).toHaveBeenCalledOnce();
    });
});

describe('what belongs to one visitor', () => {
    beforeEach(() => {
        ask.mockImplementation(() => Promise.resolve(Response.json(FOUND)));
    });

    it('is never kept, and names the visitor and customer', async () => {
        await expect(searchShop({ kind: null, word: 'kip' })).resolves.toEqual(
            FOUND,
        );
        expect(lastAddress()).toBe(`${PLACE}/search?word=kip`);
        const options = ask.mock.lastCall?.[1];
        expect(options).toMatchObject({ cache: 'no-store' });
        expect(options).not.toHaveProperty('next');
        expect(lastHeaders().get('x-visitor-ip')).toBe('192.0.2.7');
        expect(lastHeaders().get('authorization')).toBe(
            'Bearer token-of-customer',
        );
    });

    it('goes with whose page it is, and is reported as theirs', async () => {
        ask.mockImplementation(() =>
            Promise.resolve(
                Response.json(FOUND, { headers: { 'x-page-person': 'cus_1' } }),
            ),
        );
        await forOwner('cus_1', () => searchShop({ kind: null, word: 'kip' }));
        expect(lastHeaders().get('x-page-person')).toBe('cus_1');
        expect(nameCustomer).toHaveBeenCalledExactlyOnceWith('cus_1');
        await searchShop({ kind: null, word: 'kip' });
        expect(lastHeaders().has('x-page-person')).toBe(false);
    });

    it('sends no token for a guest', async () => {
        readSession.mockResolvedValue(null);
        await searchShop({ kind: null, word: 'kip' });
        expect(lastHeaders().has('authorization')).toBe(false);
    });

    it('takes the address that the server in front added', async () => {
        incoming.set('x-forwarded-for', '203.0.113.1, 192.0.2.9');
        await searchShop({ kind: null, word: 'kip' });
        expect(lastHeaders().get('x-visitor-ip')).toBe('192.0.2.9');
    });

    it('asks the status with a pass afresh', async () => {
        ask.mockResolvedValue(Response.json({ ...STATUS, orderingOn: true }));
        await expect(readCurrentStatus('pass')).resolves.toMatchObject({
            orderingOn: true,
        });
        expect(lastHeaders().get('x-order-pass')).toBe('pass');
        expect(ask.mock.lastCall?.[1]).toMatchObject({ cache: 'no-store' });
    });

    it('asks the status for the checkout afresh, without a pass too', async () => {
        ask.mockResolvedValue(Response.json({ ...STATUS, orderingOn: false }));
        await expect(readCurrentStatus(null)).resolves.toMatchObject({
            orderingOn: false,
        });
        expect(lastHeaders().has('x-order-pass')).toBe(false);
        expect(ask.mock.lastCall?.[1]).toMatchObject({ cache: 'no-store' });
    });

    it('asks the menu with a preview code afresh', async () => {
        ask.mockResolvedValue(Response.json(MENU));
        await expect(readMenuWithDraft('signed')).resolves.toEqual(MENU);
        expect(lastAddress()).toBe(`${PLACE}/menu?code=signed&locale=nl`);
        expect(ask.mock.lastCall?.[1]).toMatchObject({ cache: 'no-store' });
    });
});

describe('an address', () => {
    beforeEach(() => {
        ask.mockResolvedValue(new Response(null, { status: 404 }));
    });

    it('holds each part as one part', async () => {
        await changeLine('cart/1', 'line?2', { ...ACTION, pieces: 2 });
        expect(lastAddress()).toBe(`${PLACE}/cart/cart%2F1/lines/line%3F2`);
        expect(lastBody()).toEqual({ ...ACTION, pieces: 2 });
    });

    it.each(['', '.', '..'])('is not asked with the part "%s"', async (id) => {
        await expect(readCart(id)).resolves.toEqual({
            code: ProblemCode.NotFound,
            values: {},
        });
        expect(ask).not.toHaveBeenCalled();
    });

    it('holds the key of an order, and the body that of the action', async () => {
        await cancelOrder({ key: SECRET, number: '1001' }, ACTION);
        expect(lastAddress()).toBe(`${PLACE}/orders/1001/cancel?key=${SECRET}`);
        expect(lastBody()).toEqual(ACTION);
    });

    it('leaves the key out for a signed-in owner', async () => {
        await readOrder({ key: null, number: '1001' });
        expect(lastAddress()).toBe(`${PLACE}/orders/1001`);
    });

    it('asks about the pass of the owner with the code in the body', async () => {
        ask.mockResolvedValue(Response.json({ works: false }));
        await expect(checkOrderPass({ code: SECRET })).resolves.toEqual({
            works: false,
        });
        expect(lastAddress()).toBe(
            'http://medusa.example.test:9000/internal/order-pass',
        );
        expect(lastBody()).toEqual({ code: SECRET });
    });

    it('reaches the own addresses of Medusa', async () => {
        ask.mockResolvedValue(
            Response.json({ deleted: true, id: 'cuaddr_1', parent: {} }),
        );
        await expect(removeAddress('cuaddr_1')).resolves.toEqual({
            deleted: true,
            id: 'cuaddr_1',
        });
        expect(lastAddress()).toBe(
            'http://medusa.example.test:9000/store/customers/me/addresses/cuaddr_1?fields=id',
        );
        expect(ask.mock.lastCall?.[1]).toMatchObject({ method: 'DELETE' });
    });
});

it('asks price and stock of now for each visit', async () => {
    const now = { dishes: [], packages: [] };
    ask.mockImplementation(() => Promise.resolve(Response.json(now)));
    await expect(readMenuNow()).resolves.toEqual(now);
    expect(lastAddress()).toBe(`${PLACE}/menu/now`);
    await expect(readItemsNow(['prod_1', 'prod_2'])).resolves.toEqual(now);
    expect(lastAddress()).toBe(`${PLACE}/menu/now?ids=prod_1%2Cprod_2`);
    expect(keepAs).not.toHaveBeenCalled();
});

describe('the customer', () => {
    it('is known to the reports by the id that Medusa gave', async () => {
        const customer = {
            addresses: [],
            email: 'noor@example.test',
            first_name: 'Noor',
            id: 'cus_1',
            last_name: null,
            phone: null,
        };
        ask.mockResolvedValue(Response.json({ customer }));
        await readCustomer();
        expect(nameCustomer).toHaveBeenCalledExactlyOnceWith('cus_1');
    });

    it('is asked with the id alone where only the id counts', async () => {
        ask.mockResolvedValue(Response.json({ customer: { id: 'cus_1' } }));
        await expect(readCustomer()).resolves.toEqual({
            customer: { id: 'cus_1' },
        });
        expect(lastAddress()).toBe(
            'http://medusa.example.test:9000/store/customers/me?fields=id',
        );
    });

    it('is refused when Medusa leaves out a field', async () => {
        const address = { address_1: 'Voorbeeldstraat', id: 'cuaddr_1' };
        ask.mockResolvedValue(
            Response.json({ customer: { addresses: [address], id: 'cus_1' } }),
        );
        await expect(readCustomerWithAddresses()).resolves.toMatchObject({
            code: ProblemCode.Busy,
        });
        expect(captureError).toHaveBeenCalledOnce();
        const fields = new URL(lastAddress()).searchParams.get('fields');
        expect(fields?.split(',')).toEqual(
            expect.arrayContaining(['id', 'first_name', 'addresses.address_1']),
        );
        expect(fields).not.toContain('*');
    });

    it('is nobody when the session has ended', async () => {
        ask.mockResolvedValue(Response.json({}, { status: 401 }));
        await readCustomer();
        expect(nameCustomer).not.toHaveBeenCalled();
    });
});

describe('whose report it is', () => {
    const customer = {
        addresses: [],
        email: 'noor@example.test',
        first_name: 'Noor',
        id: 'cus_1',
        last_name: 'Voorbeeld',
        phone: null,
    };

    it('is said by Medusa, and by nothing the browser adds', async () => {
        readSession.mockResolvedValue('invented-token');
        incoming.set('x-visitor-ip', '198.51.100.9');
        ask.mockResolvedValue(Response.json({ customer }));
        await expect(readCustomerId()).resolves.toBe('cus_1');
        expect(lastHeaders().get('authorization')).toBe(
            'Bearer invented-token',
        );
        expect(lastHeaders().has('x-visitor-ip')).toBe(false);
    });

    it('is not asked without a session', async () => {
        readSession.mockResolvedValue(null);
        await expect(readCustomerId()).resolves.toBeNull();
        expect(ask).not.toHaveBeenCalled();
    });

    it.each([
        ['a cookie somebody made up', 401],
        ['a Medusa that is broken', 500],
    ])('is nobody with %s', async (_, status) => {
        readSession.mockResolvedValue('invented-token');
        ask.mockResolvedValue(new Response('{}', { status }));
        await expect(readCustomerId()).resolves.toBeNull();
    });

    it('is nobody when Medusa takes longer than 2 seconds', async () => {
        const timeout = vi.spyOn(AbortSignal, 'timeout');
        readSession.mockResolvedValue('invented-token');
        ask.mockRejectedValue(new DOMException('Too late', 'TimeoutError'));
        await expect(readCustomerId()).resolves.toBeNull();
        expect(timeout).toHaveBeenCalledExactlyOnceWith(2000);
    });
});

describe('a refusal', () => {
    it('is the problem that Medusa gave', async () => {
        const problem = {
            code: ProblemCode.TooManyAttempts,
            values: { limit: 'postcode', waitSeconds: 60 },
        };
        ask.mockResolvedValue(Response.json(problem, { status: 429 }));
        const answer = await findAddress({
            addition: '',
            number: '1',
            postcode: '1234 AB',
        });
        expect(answer).toEqual(problem);
        expect(isProblem(answer)).toBe(true);
        expect(captureError).not.toHaveBeenCalled();
    });

    it('keeps the cart that came with it', async () => {
        const refusal = {
            cart: EMPTY_CART,
            code: ProblemCode.LineGone,
            values: {},
        };
        ask.mockResolvedValue(Response.json(refusal, { status: 400 }));
        await expect(changeLine('cart_1', 'line_1', ACTION)).resolves.toEqual(
            refusal,
        );
    });

    it('leaves out a cart in another shape', async () => {
        const problem = { code: ProblemCode.LineGone, values: {} };
        ask.mockResolvedValue(
            Response.json({ ...problem, cart: { lines: 1 } }, { status: 400 }),
        );
        await expect(
            addDish('cart_1', {
                ...ACTION,
                choices: [],
                dishId: 'prod_1',
                pieces: 1,
            }),
        ).resolves.toEqual(problem);
    });

    it.each([
        [401, ProblemCode.NotAllowed],
        [403, ProblemCode.NotAllowed],
        [404, ProblemCode.NotFound],
    ])('without a problem and with status %i is %s', async (status, code) => {
        ask.mockResolvedValue(
            Response.json({ message: 'free text', type: 'x' }, { status }),
        );
        await expect(
            readOrder({ key: SECRET, number: '1001' }),
        ).resolves.toEqual({ code, values: {} });
    });
});

describe('no good answer', () => {
    it.each([
        [
            'no answer',
            () => Promise.reject(new DOMException('late', 'TimeoutError')),
        ],
        [
            'a fault of Medusa',
            () => Promise.resolve(new Response('oops', { status: 500 })),
        ],
        ['another shape', () => Promise.resolve(Response.json({}))],
        ['no JSON', () => Promise.resolve(new Response('<html>'))],
    ])('is a problem after %s, and is reported', async (_, answer) => {
        ask.mockImplementation(answer);
        const result = await makeCart(ACTION);
        expect(result).toEqual({ code: ProblemCode.Busy, values: {} });
        expect(captureError).toHaveBeenCalledOnce();
    });

    it('gives up after ten seconds', async () => {
        const timeout = vi.spyOn(AbortSignal, 'timeout');
        ask.mockResolvedValue(Response.json(FOUND));
        await searchShop({ kind: null, word: 'kip' });
        expect(timeout).toHaveBeenCalledWith(10_000);
    });

    it.each([
        ['place', () => placeOrder('cart_1', ORDER)],
        ['pay', () => retryPayment(OWN_ORDER, PAYMENT)],
        [
            'way',
            () =>
                changeWayOfPaying(OWN_ORDER, { ...ACTION, way: WayToPay.Cash }),
        ],
        [
            'change',
            () =>
                reopenCart(OWN_ORDER, {
                    ...ACTION,
                    cancelsOrder: false,
                    cartId: null,
                }),
        ],
        ['cancel', () => cancelOrder(OWN_ORDER, ACTION)],
        ['returned', () => settlePayment(OWN_ORDER)],
        ['review-question', () => askReviewQuestion(OWN_ORDER)],
        [
            'again',
            () =>
                orderAgain(OWN_ORDER, {
                    ...ACTION,
                    cartId: null,
                    fromLink: false,
                }),
        ],
    ])('waits 45 seconds for %s', async (address, tell) => {
        const timeout = vi.spyOn(AbortSignal, 'timeout');
        ask.mockResolvedValue(new Response(null, { status: 404 }));
        await tell();
        expect(new URL(lastAddress()).pathname).toMatch(
            new RegExp(`/${address}$`),
        );
        expect(timeout).toHaveBeenCalledWith(45_000);
    });

    it('reports no key, id or password', async () => {
        ask.mockRejectedValue(new Error(`${PLACE}/orders/1001?key=${SECRET}`));
        await readOrder({ key: SECRET, number: '1001' });
        await signInWithPassword({
            email: 'klant@example.test',
            password: SECRET,
            staySignedIn: false,
        });
        const lines = vi
            .mocked(captureError)
            .mock.calls.map(([error]) => String(error))
            .join('\n');
        expect(lines).toContain('/store/shop/orders/:id');
        expect(lines).not.toContain(SECRET);
        expect(lines).not.toContain('1001');
        expect(lines).not.toContain('klant@example.test');
    });
});

describe('a file', () => {
    it('is passed on as it is', async () => {
        const name = 'minomarkt-رسید-2026-05-19-سفارش-1001-a4.pdf';
        ask.mockResolvedValue(
            new Response('%PDF', {
                headers: {
                    'content-disposition': create(name, { type: 'inline' }),
                    'content-type': 'application/pdf',
                },
            }),
        );
        const file = await readReceipt(
            { key: SECRET, number: '1001' },
            'document_1',
        );
        if (isProblem(file)) {
            throw new Error('The receipt was refused.');
        }
        expect(file.name).toBe(name);
        await expect(file.text()).resolves.toBe('%PDF');
        expect(lastAddress()).toBe(
            `${PLACE}/orders/1001/receipt?document=document_1&key=${SECRET}`,
        );
        expect(ask.mock.lastCall?.[1]).toMatchObject({ cache: 'no-store' });
    });

    it.each(['../other.pdf', 'minomarkt-other.html', ''])(
        'refuses a receipt filename outside the contract: %s',
        async (name) => {
            ask.mockResolvedValue(
                new Response('%PDF', {
                    headers: {
                        'content-disposition': create(name, { type: 'inline' }),
                        'content-type': 'application/pdf',
                    },
                }),
            );
            await expect(
                readReceipt({ key: SECRET, number: '1001' }, null),
            ).resolves.toEqual({ code: ProblemCode.Busy, values: {} });
        },
    );

    it('of another kind is refused', async () => {
        ask.mockResolvedValue(Response.json({}));
        await expect(
            readReceipt({ key: SECRET, number: '1001' }, null),
        ).resolves.toEqual({ code: ProblemCode.Busy, values: {} });
    });

    it.each(Object.values(OwnDataKind))('with own data as %s', async (kind) => {
        ask.mockResolvedValue(
            new Response('{}', {
                headers: { 'content-type': `${kind}; charset=utf-8` },
            }),
        );
        const file = await readPrivacyFile({ code: SECRET }, kind);
        expect(new Headers(ask.mock.lastCall?.[1]?.headers).get('accept')).toBe(
            kind,
        );
        expect(isProblem(file)).toBe(false);
        expect(lastAddress()).toBe(`${PLACE}/privacy/file`);
        expect(lastBody()).toEqual({ code: SECRET });
    });
});
