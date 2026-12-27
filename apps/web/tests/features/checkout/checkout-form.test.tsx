import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import {
    PayMethod,
    TotalChangeKind,
    TotalChangeSubject,
    WayToPay,
} from '@minomarkt/shared/values/order';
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
import { EXAMPLE_PICKUP, TODAY } from './example-pickup';

const { lostCoupons, replaceMessages, saveDetails, snapshot, submitOrder } =
    vi.hoisted(() => {
        const snapshot: { current: Record<string, unknown> } = { current: {} };
        return {
            lostCoupons: vi.fn(),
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
vi.mock('~/features/checkout/read-times', () => ({ readTimes: vi.fn() }));
vi.mock('~/features/checkout/save-details', () => ({ saveDetails }));
vi.mock('~/features/checkout/submit-order', () => ({ submitOrder }));
vi.mock('~/features/measuring', () => ({
    measureAddPaymentInfo: vi.fn(),
    measureBeginCheckout: vi.fn(),
    measureCheckoutRejected: vi.fn(),
    measureSelectPickupSlot: vi.fn(),
    openPrivatePage: vi.fn(),
}));
vi.mock('~/lib/press-guard', () => ({ holdPress: () => () => undefined }));
vi.mock('~/components/messages', () => ({
    MessageSource: { Checkout: 'checkout' },
    replaceMessages,
}));

const CART = { ...EXAMPLE_CART, count: 1 };
const KEPT = { cart: CART, keptUntil: 1 };
const LOADED = { kept: KEPT, problem: null };
const SELLER = {
    address: {
        city: 'Voorbeeldstad',
        latitude: null,
        locality: '',
        longitude: null,
        postcode: '1234 AB',
        street: 'Voorbeeldstraat 1',
    },
    email: 'winkel@example.test',
    kvk: '12345678',
    legalName: 'Voorbeeldwinkel',
    phone: '0200001234',
    vat: 'NL000000000B00',
};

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
            privacyUrl="/privacybeleid/"
            seller={SELLER}
            waysToConfirm={{ confirmsByMail: true, confirmsBySms: false }}
            ways={ways}
        />,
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
    saveDetails.mockResolvedValue(LOADED);
    snapshot.current = {
        cart: CART,
        isWaiting: false,
        orderAddress: null,
        store: {
            read: () => ({ cart: CART }),
            settled: () => Promise.resolve(true),
            take: vi.fn(),
        },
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

    it('saves nothing of the form while the order is placed', async () => {
        let answer: (placed: object) => void = () => undefined;
        submitOrder.mockReturnValue(
            new Promise((resolve) => {
                answer = resolve;
            }),
        );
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
            answer({
                kept: KEPT,
                problem: { code: ProblemCode.Busy, values: {} },
            });
        });
        await waitFor(() => expect(note.closest('[inert]')).toBeNull());
        expect(saveDetails).not.toHaveBeenCalled();
    });

    it('says that card is not possible without card fields', async () => {
        openCheckout({
            cart: {
                ...CART,
                amounts: {
                    ...CART.amounts,
                    total: { ...CART.amounts.total, netCents: 1000 },
                },
            },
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
        expect(lostCoupons).toHaveBeenCalledWith({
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
