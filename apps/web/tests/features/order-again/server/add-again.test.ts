import { ProblemCode } from '@minomarkt/shared/problems';
import { answerAsShop } from '@minomarkt/web/tests/server/answer-as-shop';
import { beforeEach, expect, it, vi } from 'vitest';

import { WishKind } from '~/features/cart/wish-kind';
import { addAgain } from '~/features/order-again/server/add-again';
import { forOwner } from '~/server/owner-of-page';

const mocks = vi.hoisted(() => ({
    changeCart: vi.fn(),
    keepCart: vi.fn(),
    orderAgain: vi.fn(),
    readCartOfVisitor: vi.fn(),
    readCustomer: vi.fn(),
    readMenu: vi.fn(),
}));

vi.mock('~/features/cart/server/cart-calls', () => mocks);
vi.mock('~/features/cart/server/cart-cookie', () => mocks);
vi.mock('~/server/session', () => ({
    readSession: () => Promise.resolve('invented-token'),
}));
vi.mock('~/server/shop', () => mocks);

const ASKED = {
    fromLink: true,
    key: 'invented-key',
    kind: WishKind.OrderAgain,
    order: { key: 'order-key', number: '1042' },
} as const;
const DONE = {
    again: {
        added: [{ googleId: '1', name: 'Ayran', priceCents: 200, quantity: 2 }],
        separated: [],
        skipped: [],
    },
    cart: {
        lines: [
            {
                googleId: '1',
                id: 'line_1',
                name: 'Ayran',
                pieceCents: 200,
                pieces: 2,
            },
        ],
        packages: [],
    },
    cartId: 'cart_new',
};
const REFUSED = [
    { kind: 'error', text: 'Bestelling kon niet opnieuw worden geplaatst.' },
];

interface Change {
    readonly send: (cartId: string) => Promise<object>;
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.keepCart.mockResolvedValue(100);
    mocks.readMenu.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
    mocks.changeCart.mockImplementation(async ({ send }: Change) => {
        const answer = await send('cart_old');
        return { kept: undefined, problem: 'code' in answer ? answer : null };
    });
});

it('keeps the cart that the shop made', async () => {
    mocks.readCartOfVisitor.mockResolvedValue(null);
    mocks.orderAgain.mockResolvedValue(DONE);
    expect(await addAgain(ASKED)).toEqual({
        kept: { cart: DONE.cart, keptUntil: 100 },
        problem: null,
        told: {
            added: [{ id: 'line_1', pieces: 2 }],
            messages: [
                { kind: 'success', text: '2 producten opnieuw toegevoegd.' },
            ],
        },
    });
    expect(mocks.orderAgain).toHaveBeenCalledExactlyOnceWith(ASKED.order, {
        cartId: null,
        fromLink: true,
        key: 'invented-key',
    });
    expect(mocks.keepCart).toHaveBeenCalledExactlyOnceWith(
        'cart_new',
        DONE.cart,
    );
});

it('adds to the cart that is there', async () => {
    mocks.readCartOfVisitor.mockResolvedValue({ id: 'cart_old' });
    mocks.orderAgain.mockResolvedValue({ ...DONE, cartId: 'cart_old' });
    await addAgain(ASKED);
    expect(mocks.orderAgain).toHaveBeenCalledExactlyOnceWith(ASKED.order, {
        cartId: 'cart_old',
        fromLink: true,
        key: 'invented-key',
    });
    expect(mocks.keepCart).toHaveBeenCalledExactlyOnceWith(
        'cart_old',
        DONE.cart,
    );
});

it('leaves the cart alone after a wrong link', async () => {
    mocks.readCartOfVisitor.mockResolvedValue({ id: 'cart_old' });
    mocks.orderAgain.mockResolvedValue({
        code: ProblemCode.NotFound,
        values: {},
    });
    expect(await addAgain(ASKED)).toMatchObject({
        kept: undefined,
        problem: { code: ProblemCode.NotPossibleNow },
        told: { added: [], messages: REFUSED },
    });
    expect(mocks.keepCart).not.toHaveBeenCalled();
});

it('starts a new cart when the old one became an order', async () => {
    mocks.readCartOfVisitor.mockResolvedValue({ id: 'cart_old' });
    mocks.changeCart.mockResolvedValue({
        kept: null,
        problem: {
            code: ProblemCode.CartAlreadyOrdered,
            values: { address: '/afrekenen/bestelling-ontvangen/7/' },
        },
    });
    mocks.orderAgain.mockResolvedValue(DONE);
    await addAgain(ASKED);
    expect(mocks.keepCart).toHaveBeenCalledExactlyOnceWith(
        'cart_new',
        DONE.cart,
    );
});

it.each([null, { id: 'cart_old' }])(
    'does not call it refused when the shop is silent: %o',
    async (visitor) => {
        mocks.readCartOfVisitor.mockResolvedValue(visitor);
        mocks.orderAgain.mockResolvedValue({
            code: ProblemCode.Busy,
            values: {},
        });
        expect(await addAgain(ASKED)).toMatchObject({
            kept: undefined,
            problem: { code: ProblemCode.Busy },
            told: {
                messages: [
                    {
                        kind: 'error',
                        text: 'Er ging iets mis. Probeer het opnieuw.',
                    },
                ],
            },
        });
    },
);

it('says that another customer is signed in', async () => {
    mocks.readCartOfVisitor.mockResolvedValue(null);
    mocks.orderAgain.mockImplementation(answerAsShop('cus_1', DONE));
    const { told } = await forOwner('cus_2', () => addAgain(ASKED));
    expect(told?.messages).toEqual([
        {
            kind: 'error',
            text: 'Je bent intussen met een ander account ingelogd. Er is niets opgeslagen.',
        },
    ]);
    expect(mocks.keepCart).not.toHaveBeenCalled();
});
