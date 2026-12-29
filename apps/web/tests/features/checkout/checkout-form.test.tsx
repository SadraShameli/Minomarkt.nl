import { ProblemCode } from '@minomarkt/shared/problems';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import {
    PayMethod,
    TotalChangeKind,
    TotalChangeSubject,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CheckoutForm } from '~/features/checkout/checkout-form';
import type { WaysThatAreOn } from '~/features/order';

import { EXAMPLE_CART } from './example-cart';
import { EXAMPLE_PICKUP, TODAY, TOMORROW } from './example-pickup';

const {
    lostCoupons,
    openPrivatePage,
    askCheckoutNow,
    replaceMessages,
    saveDetails,
    snapshot,
    submitOrder,
} = vi.hoisted(() => {
    const snapshot: { current: Record<string, unknown> } = { current: {} };
    return {
        lostCoupons: vi.fn(),
        openPrivatePage: vi.fn(),
        askCheckoutNow: vi.fn(),
        replaceMessages: vi.fn(),
        saveDetails: vi.fn(),
        snapshot,
        submitOrder: vi.fn<(sent: { readonly key: string }) => unknown>(),
    };
});

vi.mock('~/features/cart', () => ({
    lostCoupons,
    useCart: () => snapshot.current,
}));
vi.mock('~/features/checkout/summary', () => ({ Summary: () => null }));
vi.mock('~/features/checkout/checkout-parts', () => ({
    CheckoutSection: ({ children }: { children: ReactNode }) => children,
    useCheckoutParts: () => ({ showFilled: vi.fn() }),
}));
vi.mock('~/features/checkout/ask-checkout', () => ({ askCheckoutNow }));
vi.mock('~/features/checkout/actions', () => ({
    saveDetails,
    submitOrder,
}));
vi.mock('~/features/measuring', () => ({
    measureAddPaymentInfo: vi.fn(),
    measureBeginCheckout: vi.fn(),
    measureCheckoutRejected: vi.fn(),
    measureSelectPickupSlot: vi.fn(),
    openPrivatePage,
}));
vi.mock('~/lib/press-guard', () => ({ holdPress: () => () => undefined }));
vi.mock('~/components/messages', () => ({
    MessageSource: { Checkout: 'checkout' },
    replaceMessages,
}));

const CART = { ...EXAMPLE_CART, count: 1 };
const CART_TO_PAY = {
    ...CART,
    amounts: {
        ...CART.amounts,
        total: { ...CART.amounts.total, netCents: 1000 },
    },
};
const KEPT = { cart: CART, keptUntil: 1 };
const LOADED = { kept: KEPT, problem: null };

function refuse(problem: ShopProblem): void {
    submitOrder.mockResolvedValue({ kept: KEPT, problem });
}

function openCheckout({
    cart = CART,
    ways = {
        payMethods: [PayMethod.Ideal],
        waysToPay: [WayToPay.Online, WayToPay.Cash],
    },
}: { cart?: CartView; ways?: WaysThatAreOn } = {}): void {
    snapshot.current = { ...snapshot.current, cart };
    render(
        <CheckoutForm
            accountEmail={null}
            addresses={[]}
            card={null}
            collector={{ firstName: 'Noor', lastName: '', phone: '0200001234' }}
            firstCart={cart}
            firstPickup={EXAMPLE_PICKUP}
            loaded={LOADED}
            contactUrl="/bezoek/"
            customerId="cus_1"
            privacyUrl="/privacybeleid/"
            ways={ways}
        />,
        { wrapper: WithQuery },
    );
}

function box(): HTMLElement {
    return screen.getByRole('checkbox', { name: /zelf moet ophalen/ });
}

async function press(name = 'Bestelling plaatsen'): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole('button', { name }));
    });
}

beforeEach(() => {
    window.sessionStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
    lostCoupons.mockReturnValue([]);
    askCheckoutNow.mockResolvedValue({
        cart: LOADED,
        closed: null,
        pickup: EXAMPLE_PICKUP,
    });
    saveDetails.mockResolvedValue(LOADED);
    snapshot.current = {
        cart: CART,
        isWaiting: false,
        orderAddress: null,
        cartClient: {
            follow: (ask: () => Promise<unknown>) => ask(),
            hold: () => () => undefined,
            open: vi.fn(),
            read: () => snapshot.current,
            save: async (send: () => Promise<object>) => ({
                before: CART,
                ...(await send()),
            }),
            settled: () => Promise.resolve(true),
            standOnPageOf: vi.fn(),
            take: vi.fn(),
        },
        isKnown: true,
    };
});

afterEach(() => {
    vi.resetAllMocks();
});

describe('CheckoutForm', () => {
    it('goes to the box when it is not ticked, and sends nothing', async () => {
        openCheckout();
        await press();
        await screen.findByText(/Bevestig dat je begrijpt/);
        expect(submitOrder).not.toHaveBeenCalled();
    });

    it('keeps box, key and what was typed after a refusal', async () => {
        refuse({
            code: ProblemCode.OrderingOff,
            values: { reopensAt: null },
        });
        openCheckout();
        fireEvent.change(screen.getByLabelText('Opmerkingen'), {
            target: { value: 'Zonder ui' },
        });
        fireEvent.click(box());
        await press();
        await waitFor(() => expect(submitOrder).toHaveBeenCalledOnce());
        await waitFor(() =>
            expect(screen.getByRole('form').getAttribute('aria-busy')).toBe(
                'false',
            ),
        );
        await press();
        await waitFor(() => expect(submitOrder).toHaveBeenCalledTimes(2));
        const keys = submitOrder.mock.calls.map(([sent]) => sent.key);
        expect(keys[0]).toBe(keys[1]);
        expect(submitOrder.mock.calls[0]?.[0]).toMatchObject({
            owner: 'cus_1',
        });
        expect(box().getAttribute('aria-checked')).toBe('true');
        expect(
            screen.getByLabelText<HTMLTextAreaElement>('Opmerkingen').value,
        ).toBe('Zonder ui');
        expect(replaceMessages).toHaveBeenLastCalledWith('checkout', [
            {
                kind: 'error',
                text: 'Online bestellen staat op dit moment uit.',
            },
        ]);
    });

    it('shows and saves nothing that another customer typed', async () => {
        refuse({
            code: ProblemCode.OrderingOff,
            values: { reopensAt: null },
        });
        window.sessionStorage.setItem(
            'mino-checkout-draft',
            JSON.stringify({
                firstName: 'Sam',
                method: null,
                note: 'Zonder ui',
                owner: 'cus_2',
                phone: '0600000042',
                way: WayToPay.Cash,
            }),
        );
        openCheckout({ cart: CART_TO_PAY });
        await act(async () => undefined);
        expect(
            screen
                .getByRole('radio', { name: /Contant/ })
                .getAttribute('aria-checked'),
        ).toBe('false');
        expect(
            screen.getByLabelText<HTMLTextAreaElement>('Opmerkingen').value,
        ).toBe('');
        expect(screen.getByDisplayValue('Noor')).toBeDefined();
        expect(screen.queryByDisplayValue('Sam')).toBeNull();
        expect(screen.queryByDisplayValue('0600000042')).toBeNull();
        fireEvent.click(box());
        await press('Bestellen en betalen');
        await waitFor(() => expect(submitOrder).toHaveBeenCalledOnce());
        expect(JSON.stringify(saveDetails.mock.calls)).not.toMatch(
            /Sam|Zonder ui|0600000042/,
        );
    });

    it('saves what was typed before the page worked', async () => {
        const element = HTMLInputElement.prototype;
        const value = Object.getOwnPropertyDescriptor(element, 'value');
        const read = vi
            .spyOn(element, 'value', 'get')
            .mockImplementation(function (this: HTMLInputElement) {
                return this.name === 'firstName'
                    ? 'Vroeg'
                    : String(value?.get?.call(this));
            });
        openCheckout();
        read.mockRestore();
        const details: unknown = expect.objectContaining({
            firstName: 'Vroeg',
        });
        await waitFor(() =>
            expect(saveDetails).toHaveBeenCalledWith(
                expect.objectContaining({ details }),
            ),
        );
    });

    it('starts with the way to pay of the draft, and keeps a later choice', async () => {
        window.sessionStorage.setItem(
            'mino-checkout-draft',
            JSON.stringify({ method: null, way: WayToPay.Cash }),
        );
        openCheckout({ cart: CART_TO_PAY });
        const cash = screen.getByRole('radio', { name: /Contant/ });
        await waitFor(() =>
            expect(cash.getAttribute('aria-checked')).toBe('true'),
        );
        fireEvent.click(screen.getByRole('radio', { name: /iDEAL/ }));
        expect(cash.getAttribute('aria-checked')).toBe('false');
    });

    describe('with a time of an earlier visit that is gone', () => {
        const GONE = { day: '2027-01-12', end: '14:00', start: '13:45' };
        const FREE = { day: TOMORROW, end: '18:45', start: '18:30' };

        async function expectSaved(details: object): Promise<void> {
            const saved: unknown = expect.objectContaining(details);
            await waitFor(() =>
                expect(saveDetails).toHaveBeenLastCalledWith(
                    expect.objectContaining({ details: saved }),
                ),
            );
            expect(screen.queryByText(/niet meer beschikbaar/)).toBeNull();
        }

        it('starts with the first free time, without a word', async () => {
            openCheckout({
                cart: { ...CART, pickup: GONE, pickupByShop: false },
            });
            await expectSaved({
                pickup: EXAMPLE_PICKUP.start,
                pickupByShop: true,
            });
        });

        it('does so for a time that only the browser kept', async () => {
            window.sessionStorage.setItem(
                'mino-checkout-draft',
                JSON.stringify({ pickup: GONE, pickupByShop: false }),
            );
            openCheckout();
            await expectSaved({
                pickup: EXAMPLE_PICKUP.start,
                pickupByShop: true,
            });
        });

        it('keeps the time of the cart that is still free', async () => {
            window.sessionStorage.setItem(
                'mino-checkout-draft',
                JSON.stringify({ pickup: GONE, pickupByShop: false }),
            );
            openCheckout({
                cart: { ...CART, pickup: FREE, pickupByShop: false },
            });
            await expectSaved({ pickup: FREE, pickupByShop: false });
        });
    });

    it.each([
        ['the cart when it is empty', null, '/winkelmandje/'],
        ['the open order', '/afrekenen/invented/', '/afrekenen/invented/'],
    ])('goes to %s', (_, orderAddress, place) => {
        const replace = vi
            .spyOn(window.location, 'replace')
            .mockImplementation(() => undefined);
        snapshot.current = { ...snapshot.current, orderAddress };
        openCheckout({ cart: { ...CART, count: 0 } });
        const opened = orderAddress === null ? replace : openPrivatePage;
        expect(opened).toHaveBeenCalledExactlyOnceWith(place);
        replace.mockRestore();
    });

    it('saves nothing of the form while the order is placed', async () => {
        const { promise, resolve } = Promise.withResolvers<object>();
        submitOrder.mockReturnValue(promise);
        openCheckout();
        fireEvent.click(box());
        await press();
        await waitFor(() => expect(submitOrder).toHaveBeenCalledOnce());
        saveDetails.mockClear();
        const note = screen.getByLabelText('Opmerkingen');
        expect(note.closest('[inert]')).not.toBeNull();

        fireEvent.change(note, { target: { value: 'Te laat' } });
        fireEvent.blur(note);
        expect(window.sessionStorage.getItem('mino-checkout-draft')).toBeNull();

        await act(async () => {
            resolve({
                kept: KEPT,
                problem: { code: ProblemCode.Busy, values: {} },
            });
        });
        await waitFor(() => expect(note.closest('[inert]')).toBeNull());
        expect(saveDetails).not.toHaveBeenCalled();
    });

    it('says that card is not possible without card fields', async () => {
        openCheckout({
            cart: CART_TO_PAY,
            ways: {
                payMethods: [PayMethod.CreditCard],
                waysToPay: [WayToPay.Online],
            },
        });
        fireEvent.click(box());
        await press('Bestellen en betalen');
        await waitFor(() => {
            expect(replaceMessages).toHaveBeenLastCalledWith('checkout', [
                {
                    kind: 'error',
                    text: 'Betalen met kaart lukt nu niet. Kies een andere manier.',
                },
            ]);
        });
        expect(submitOrder).not.toHaveBeenCalled();
    });

    it('tells which discount the typed details took away', async () => {
        const lost = [{ kind: 'info', stays: true, text: 'Korting weg.' }];
        const less = { ...CART, mark: 'less' };
        saveDetails.mockResolvedValue({
            kept: { cart: less, keptUntil: 1 },
            problem: null,
        });
        lostCoupons.mockReturnValue(lost);
        openCheckout();
        await waitFor(() => {
            expect(replaceMessages).toHaveBeenCalledWith('checkout', lost);
        });
        expect(lostCoupons.mock.lastCall?.[0]).toEqual({
            after: less,
            before: CART,
        });
    });

    it('goes where the shop says after a placed order', async () => {
        const assign = vi
            .spyOn(window.location, 'assign')
            .mockImplementation(() => undefined);
        const next = 'https://www.mollie.com/checkout/example';
        submitOrder.mockResolvedValue({ next });
        openCheckout();
        fireEvent.click(box());
        await press();
        await waitFor(() =>
            expect(assign).toHaveBeenCalledExactlyOnceWith(next),
        );
        assign.mockRestore();
    });

    it('puts a full time at the list', async () => {
        refuse({
            code: ProblemCode.TimeFull,
            values: { day: TODAY, end: '18:30', start: '18:15' },
        });
        openCheckout();
        fireEvent.click(box());
        await press();
        await screen.findByText(/helaas net volgeboekt/);
    });

    it('orders a changed total only after agreeing', async () => {
        const change = {
            change: TotalChangeKind.Price,
            id: 'line_1',
            name: 'Kapsalon',
            newCents: 1100,
            oldCents: 1000,
            subject: TotalChangeSubject.Line,
        };
        refuse({
            code: ProblemCode.TotalChanged,
            values: { changes: [change], newCents: 1100, oldCents: 0 },
        });
        openCheckout();
        fireEvent.click(box());
        await press();
        const question = await screen.findByRole('alertdialog');
        expect(question.textContent).toContain('Kapsalon');
        expect(submitOrder).toHaveBeenCalledOnce();
        await act(async () => {
            fireEvent.click(
                within(question).getByRole('button', {
                    name: 'Bestellen en betalen',
                }),
            );
        });
        await waitFor(() => expect(submitOrder).toHaveBeenCalledTimes(2));
        expect(submitOrder.mock.calls[1]?.[0]).toMatchObject({
            agreedChanges: [change],
            expectedTotalCents: 1100,
            pickupConfirmed: true,
        });
    });
});

describe('the time in the checkout', () => {
    const OVER = { day: TODAY, end: '18:15', start: '18:00' };
    const timeField = () =>
        screen.getByRole<HTMLSelectElement>('combobox', { name: /Tijdstip/ });

    it('is the next one when the shop filled in one that is over', () => {
        openCheckout({ cart: { ...CART, pickup: OVER, pickupByShop: true } });
        expect(timeField().value).toBe('18:15');
        expect(screen.queryByText(/niet meer beschikbaar/)).toBeNull();
    });

    it('is the next one too when the customer chose it before', () => {
        openCheckout({ cart: { ...CART, pickup: OVER } });
        expect(timeField().value).toBe('18:15');
        expect(screen.queryByText(/niet meer beschikbaar/)).toBeNull();
    });

    it('is saved as filled in by the shop', async () => {
        openCheckout();
        const details: unknown = expect.objectContaining({
            pickup: EXAMPLE_PICKUP.start,
            pickupByShop: true,
        });
        await waitFor(() =>
            expect(saveDetails).toHaveBeenCalledWith(
                expect.objectContaining({ details }),
            ),
        );
    });

    it('is saved as chosen when the customer changes it', async () => {
        openCheckout();
        fireEvent.change(timeField(), { target: { value: '18:30' } });
        const details: unknown = expect.objectContaining({
            pickup: { day: TODAY, end: '18:45', start: '18:30' },
            pickupByShop: false,
        });
        await waitFor(() =>
            expect(saveDetails).toHaveBeenLastCalledWith(
                expect.objectContaining({ details }),
            ),
        );
    });
});
