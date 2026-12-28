import { ProblemCode } from '@minomarkt/shared/problems';
import {
    Children,
    isValidElement,
    type ReactElement,
    type ReactNode,
} from 'react';
import { beforeEach, expect, it, vi } from 'vitest';

import { CheckoutScreen } from '~/features/checkout/checkout-screen';

import { EXAMPLE_CART } from './example-cart';
import { EXAMPLE_PICKUP } from './example-pickup';

const { CheckoutForm, readOwnCustomerWithAddresses } = vi.hoisted(() => ({
    CheckoutForm: () => null,
    readOwnCustomerWithAddresses: vi.fn(),
}));

vi.mock('next-intl/server', () => ({
    getLocale: () => Promise.resolve('nl'),
    getTranslations: vi.fn(),
}));
vi.mock('~/features/account/server/own', () => ({
    readOwnCustomerWithAddresses,
}));
vi.mock('~/features/account/server/session-place', () => ({
    SessionPlace: () => null,
}));
vi.mock('~/features/cart/server/load-cart', () => ({
    loadCheckout: () =>
        Promise.resolve({
            loaded: {
                kept: { cart: { ...EXAMPLE_CART, count: 1 }, keptUntil: 1 },
                problem: null,
            },
            pickup: EXAMPLE_PICKUP,
        }),
}));
vi.mock('~/features/checkout/on-demand', () => ({ CheckoutForm }));
vi.mock('~/features/pickup-status/pass-cookie', () => ({
    readPassCode: () => Promise.resolve(null),
}));
vi.mock('~/lib/i18n/navigation', () => ({ Link: vi.fn(), redirect: vi.fn() }));
vi.mock('~/server/content/page-links', () => ({
    readPageLinks: () => Promise.resolve({}),
}));
vi.mock('~/server/shop', () => ({
    readCurrentStatus: () => Promise.resolve({ orderingOn: true }),
    readSettings: () =>
        Promise.resolve({
            keys: { mollieProfileId: '', mollieTestMode: true },
            messages: { confirmsByMail: true, confirmsBySms: false },
            ordering: {
                payMethods: [],
                showSavedAddresses: true,
                waysToPay: [],
            },
        }),
}));

type Element = ReactElement<{ readonly children?: ReactNode }>;

function elementsIn(node: ReactNode): Element[] {
    return Children.toArray(node).flatMap((child) =>
        isValidElement<Element['props']>(child)
            ? [child, ...elementsIn(child.props.children)]
            : [],
    );
}

async function openedForm(): Promise<Element | undefined> {
    const screen = await CheckoutScreen({ introduction: '', title: 'Kassa' });
    return elementsIn(screen).find(({ type }) => type === CheckoutForm);
}

beforeEach(() => {
    vi.resetAllMocks();
});

it('starts a new form for another customer', async () => {
    for (const id of ['cus_1', 'cus_2']) {
        readOwnCustomerWithAddresses.mockResolvedValue({
            customer: { addresses: [], email: 'gast@example.test', id },
        });
        const form = await openedForm();
        expect(form?.props).toMatchObject({ customerId: id });
        expect(form?.key).toContain(id);
    }
});

it('is open to a guest', async () => {
    readOwnCustomerWithAddresses.mockResolvedValue({
        code: ProblemCode.NotAllowed,
        values: {},
    });
    expect((await openedForm())?.props).toMatchObject({ customerId: null });
});

it('takes nobody for a guest while the shop is busy', async () => {
    readOwnCustomerWithAddresses.mockResolvedValue({
        code: ProblemCode.Busy,
        values: {},
    });
    expect(await openedForm()).toBeUndefined();
});
