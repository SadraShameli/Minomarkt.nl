import { ProblemCode } from '@minomarkt/shared/problems';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { OrderView } from '@minomarkt/shared/shapes/order';
import { Locale } from '@minomarkt/shared/values/locale';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';
import { OrderState, PaymentState } from '@minomarkt/shared/values/order';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { render, screen, within } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    OrderHidden,
    Unseen,
    unseenAfter,
} from '~/features/order/order-hidden';
import { OrderRow } from '~/features/order/order-kinds';
import { readShownOrder, showOrder } from '~/features/order/read-order';
import { ShownOrder } from '~/features/order/shown-order';

import { EXAMPLE_PAGES, EXAMPLE_SETTINGS } from './example-settings';
import { ORDER_EXAMPLES } from './order-examples';
import { OrderParts } from './order-parts-of-page';
import { orderWordsIn } from './order-words-in';

const ORDER = { key: 'invented-key-1', number: '1001' };
const PRIVATE_PAGE =
    '/afrekenen/bestelling-ontvangen/1001/?code=invented-key-1';
const SHOWN_PAGE = '/afrekenen/bestelling-ontvangen/1001/?code=invented-key-1';
const SHOWN_PAY_PAGE = '/afrekenen/betalen/1001/?code=invented-key-1';

const { readers } = vi.hoisted(() => ({
    readers: {
        readOrder: vi.fn(),
        readSession: vi.fn(),
        readSettings: vi.fn(),
        settlePayment: vi.fn(),
    },
}));

vi.mock('~/server/shop', () => readers);
vi.mock('~/server/session', () => ({ readSession: readers.readSession }));
vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));
vi.mock('next-intl/server', () => ({
    getLocale: () => Promise.resolve('nl'),
    getTranslations: (part: 'account' | 'order') =>
        Promise.resolve(translatorIn(Locale.Dutch, part)),
}));
vi.mock('~/features/order/shop-pages', () => ({
    readShopPages: () => Promise.resolve({}),
}));
vi.mock('~/features/order-again', () => ({
    OrderAgainButton: ({ children }: PropsWithChildren) => (
        <button type="button">{children}</button>
    ),
}));
vi.mock('~/components/map/shop-map', () => ({ ShopMap: () => null }));
vi.mock('~/components/drawings/moving-drawing', () => ({
    MovingDrawing: ({ children }: PropsWithChildren) => children,
}));

function exampleOf(row: OrderRow): OrderView {
    const example = ORDER_EXAMPLES.find((one) => one.row === row);
    if (example === undefined) {
        throw new Error(`No example of row ${row}`);
    }
    return example.view;
}

function show(
    view: OrderView,
    isSignedIn = false,
    settings = EXAMPLE_SETTINGS,
    locale: Locale = Locale.Dutch,
) {
    const shown = showOrder({
        account: translatorIn(locale, 'account'),
        isSignedIn,
        order: ORDER,
        pages: EXAMPLE_PAGES,
        settings,
        view,
        words: orderWordsIn(locale),
    });
    render(
        withMessages(
            locale,
            <OrderParts isSignedIn={isSignedIn} shown={shown} />,
        ),
    );
    return shown;
}

beforeEach(() => {
    vi.resetAllMocks();
    readers.readSettings.mockResolvedValue(EXAMPLE_SETTINGS);
    readers.readSession.mockResolvedValue(null);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the order on its page', () => {
    it.each(ORDER_EXAMPLES)('shows: $name', ({ row, view }) => {
        const { isReceived } = show(view);
        expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
        expect(screen.getByText('Jouw bestelling')).toBeDefined();
        expect(screen.getAllByRole('link', { name: 'Contact' })).toHaveLength(
            1,
        );
        expect(isReceived).toBe(row >= OrderRow.ReceivedPaid);
    });

    it('gives the private link to keep only when no message comes', () => {
        const view = exampleOf(OrderRow.ReceivedPaid);
        const link = `https://shop.example.test${SHOWN_PAGE}`;
        const blocked = { ...view, messagesBy: null };
        show(view);
        show({ ...view, messagesBy: MessageChannel.Sms }, false, {
            ...EXAMPLE_SETTINGS,
            messages: { ...EXAMPLE_SETTINGS.messages, confirmsBySms: true },
        });
        expect(screen.queryByText(link)).toBeNull();
        show(blocked);
        expect(screen.getByText(link)).toBeDefined();
    });

    it('goes to the pay page with the key', () => {
        show(exampleOf(OrderRow.PaymentFailed));
        expect(
            screen
                .getByRole('link', { name: 'Opnieuw betalen' })
                .getAttribute('href'),
        ).toBe(SHOWN_PAY_PAGE);
    });

    it('looks again with a full load', () => {
        show(exampleOf(OrderRow.PaymentOpen));
        expect(
            screen
                .getByRole('link', { name: 'Pagina vernieuwen' })
                .getAttribute('href'),
        ).toBe(SHOWN_PAGE);
    });

    it('gives no way to a payment at an unknown place', () => {
        show(exampleOf(OrderRow.PaymentOpen));
        expect(
            screen.queryByRole('link', { name: 'Verder met betalen' }),
        ).toBeNull();
    });

    it('shows the address, parking, note and collector', () => {
        show({
            ...exampleOf(OrderRow.ReceivedPaid),
            collector: { name: 'Robin Voorbeeld', phone: '0612345678' },
            note: 'Zonder ui',
        });
        for (const text of [
            /Voorbeeldstraat/,
            'Parkeren is gratis bij Voorbeeldplein.',
            'Zonder ui',
            'Robin Voorbeeld',
        ]) {
            expect(screen.getByText(text)).toBeDefined();
        }
    });

    it('links the orders only for a signed-in customer', () => {
        const view = exampleOf(OrderRow.ReceivedPaid);
        show(view, true);
        const links = within(screen.getByRole('navigation'));
        expect(
            links.getByRole('link', { name: 'Bekijk mijn bestellingen' }),
        ).toBeDefined();
        expect(
            links
                .getByRole('link', { name: 'Beoordeel ons op Google' })
                .getAttribute('target'),
        ).toBe('_blank');
    });

    it('lets a placed order be ordered again, once', () => {
        show(exampleOf(OrderRow.ReceivedPaid));
        expect(
            screen.getAllByRole('button', { name: 'Opnieuw bestellen' }),
        ).toHaveLength(1);
    });

    it('asks a guest to make an account', () => {
        show(exampleOf(OrderRow.ReceivedPaid));
        expect(
            screen
                .getByRole('link', { name: 'Inloggen of account aanmaken' })
                .getAttribute('href'),
        ).toBe('/account/');
    });

    it('says that the payment did not start after 20 seconds', () => {
        const view = exampleOf(OrderRow.PaymentBeingMade);
        const start = Date.parse(view.placedAt);
        const failure = /niet gelukt om de betaling te starten/;
        vi.setSystemTime(start + 19_000);
        show(view);
        expect(screen.queryByText(failure)).toBeNull();
        vi.setSystemTime(start + 20_000);
        show(view);
        expect(screen.getByText(failure)).toBeDefined();
    });

    it('asks a review question only for an order that goes on', () => {
        const failedAt = (row: OrderRow) =>
            show(exampleOf(row)).review?.order.hasFailed;
        expect(failedAt(OrderRow.PaymentFailed)).toBe(true);
        expect(failedAt(OrderRow.ReceivedPaid)).toBe(false);
        expect(failedAt(OrderRow.CancelledUnpaid)).toBe(true);
    });
});

it.each(ORDER_EXAMPLES)(
    'hands over no more than the shape: $name',
    ({ view }) => {
        const shown = showOrder({
            account: translatorIn(Locale.Dutch, 'account'),
            isSignedIn: false,
            order: ORDER,
            pages: EXAMPLE_PAGES,
            settings: EXAMPLE_SETTINGS,
            view,
            words: orderWordsIn(Locale.Dutch),
        });
        expect(ShownOrder.parse(shown)).toEqual(shown);
    },
);

describe('reading an order', () => {
    const waiting = exampleOf(OrderRow.PaymentOpen);
    const received = exampleOf(OrderRow.ReceivedPaid);

    it('looks at the payment once when the customer comes back', async () => {
        readers.readOrder.mockResolvedValue(waiting);
        readers.settlePayment.mockResolvedValue(received);
        const answer = await readShownOrder(ORDER, { isReturning: true });
        expect(readers.settlePayment).toHaveBeenCalledExactlyOnceWith(ORDER);
        expect(answer).toMatchObject({ isReceived: true });
    });

    it('recovers a paid attempt still waiting for booking', async () => {
        readers.readOrder.mockResolvedValue({
            ...waiting,
            lastAttempt: { ...waiting.lastAttempt, state: PaymentState.Paid },
        });
        readers.settlePayment.mockResolvedValue(received);
        const shown = await readShownOrder(ORDER, { isReturning: true });
        expect(shown).toMatchObject({ isReceived: true });
        expect(readers.settlePayment).toHaveBeenCalledExactlyOnceWith(ORDER);
    });

    it.each([OrderState.Received, OrderState.Preparing, OrderState.Ready])(
        'settles an outstanding paid difference in %s',
        async (state) => {
            readers.readOrder.mockResolvedValue({
                ...waiting,
                state,
                openCents: 500,
                lastAttempt: {
                    ...waiting.lastAttempt,
                    state: PaymentState.Paid,
                },
            });
            readers.settlePayment.mockResolvedValue(received);
            await readShownOrder(ORDER, { isReturning: true });
            expect(readers.settlePayment).toHaveBeenCalledExactlyOnceWith(
                ORDER,
            );
        },
    );

    it('drops a revoked link after settlement failed', async () => {
        readers.readOrder.mockResolvedValueOnce(waiting).mockResolvedValueOnce({
            ...waiting,
            lastAttempt: { ...waiting.lastAttempt, payAddress: null },
        });
        readers.settlePayment.mockResolvedValue({
            code: ProblemCode.Busy,
            values: {},
        });
        const answer = await readShownOrder(ORDER, { isReturning: true });
        expect(readers.readOrder).toHaveBeenCalledTimes(2);
        expect(JSON.stringify(answer)).not.toContain('Verder met betalen');
    });

    it('does not look at the payment of a received order', async () => {
        expect(received.state).toBe(OrderState.Received);
        readers.readOrder.mockResolvedValue(received);
        await readShownOrder(ORDER, { isReturning: true });
        expect(readers.settlePayment).not.toHaveBeenCalled();
    });

    it.each([OrderState.Received, OrderState.PaymentExpired])(
        'looks at an open payment in %s too',
        async (state) => {
            readers.readOrder.mockResolvedValue({ ...waiting, state });
            readers.settlePayment.mockResolvedValue(received);
            await readShownOrder(ORDER, { isReturning: true });
            expect(readers.settlePayment).toHaveBeenCalledOnce();
        },
    );

    it('does not look at a payment that failed', async () => {
        readers.readOrder.mockResolvedValue(exampleOf(OrderRow.PaymentFailed));
        await readShownOrder(ORDER, { isReturning: true });
        expect(readers.settlePayment).not.toHaveBeenCalled();
    });

    it('does not look at the payment while the page follows', async () => {
        readers.readOrder.mockResolvedValue(waiting);
        await readShownOrder(ORDER, { isReturning: false });
        expect(readers.settlePayment).not.toHaveBeenCalled();
    });

    it('shows the order when Mollie gives no answer', async () => {
        readers.readOrder.mockResolvedValue(waiting);
        readers.settlePayment.mockResolvedValue({
            code: ProblemCode.Busy,
            values: {},
        });
        const answer = await readShownOrder(ORDER, { isReturning: true });
        expect(answer).toMatchObject({ isReceived: false });
    });

    it.each([
        { code: ProblemCode.NotFound, reason: Unseen.Hidden },
        { code: ProblemCode.NotAllowed, reason: Unseen.Hidden },
        { code: ProblemCode.Busy, reason: Unseen.OutOfReach },
    ])('answers $reason after $code', async ({ code, reason }) => {
        readers.readOrder.mockResolvedValue({ code, values: {} });
        const answer = await readShownOrder(ORDER, { isReturning: true });
        expect(isProblem(answer) && unseenAfter(answer)).toBe(reason);
    });
});

describe('an order that cannot be shown', () => {
    it('names no reason and gives two ways on', () => {
        render(
            <OrderHidden
                address=""
                pages={EXAMPLE_PAGES}
                reason={Unseen.Hidden}
            />,
        );
        expect(
            screen
                .getAllByRole('link')
                .map((link) => link.getAttribute('href')),
        ).toEqual(['/contact/', '/producten/']);
    });

    it('lets the visitor try again when the shop does not answer', () => {
        render(
            <OrderHidden
                address={PRIVATE_PAGE}
                pages={EXAMPLE_PAGES}
                reason={Unseen.OutOfReach}
            />,
        );
        expect(
            screen
                .getByRole('link', { name: 'Probeer opnieuw' })
                .getAttribute('href'),
        ).toBe(SHOWN_PAGE);
    });
});
