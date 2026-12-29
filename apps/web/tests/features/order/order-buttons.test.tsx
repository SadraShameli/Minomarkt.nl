import { WithQuery } from '@minomarkt/web/tests/with-query';
import {
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { showMessage } from '~/components/messages';
import { OrderButtonItems } from '~/features/order/order-buttons';
import { OrderAction } from '~/features/order/order-kinds';
import { AfterPress, type PressAnswer } from '~/features/order/press-answer';
import { usableButtons } from '~/features/order/usable-buttons';
import type { OrderPress } from '~/features/order/use-order-press';

import { EXAMPLE_PAGES } from './example-settings';

const ORDER = { key: 'invented-key-1', number: '1001' };
const PLACES = { googleUrl: '', order: ORDER, pages: EXAMPLE_PAGES };

type Submit = (press: OrderPress) => Promise<PressAnswer>;

const { messages, submits } = vi.hoisted(() => ({
    messages: vi.fn<typeof showMessage>(),
    submits: {
        cancelWithoutScripts: vi.fn(),
        changeWithoutScripts: vi.fn(),
        submitCancel: vi.fn<Submit>(),
        submitChange: vi.fn<Submit>(),
    },
}));

vi.mock('~/features/order/actions', () => submits);
vi.mock('~/components/messages', () => ({ showMessage: messages }));
vi.mock('~/features/order-again', () => ({ OrderAgainButton: () => null }));
vi.mock('~/server/shop', () => ({ readSettings: vi.fn() }));
vi.mock('~/environment', () => ({
    environment: { SITE_ADDRESS: 'https://shop.example.test' },
}));

function show(action: OrderAction, label: string): void {
    const buttons = usableButtons([{ action, address: null, label }], PLACES);
    render(
        <WithQuery>
            <OrderButtonItems buttons={buttons} order={ORDER} />
        </WithQuery>,
    );
}

function click(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

function answer(name: string): void {
    const question = within(screen.getByRole('alertdialog'));
    fireEvent.click(question.getByRole('button', { name }));
}

beforeEach(() => {
    vi.resetAllMocks();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe('the buttons of an order', () => {
    it('leaves out a link without an address', () => {
        expect(
            usableButtons(
                [
                    {
                        action: OrderAction.Review,
                        address: null,
                        label: 'Beoordeel ons op Google',
                    },
                ],
                PLACES,
            ),
        ).toEqual([]);
    });

    it('gives every action a sign that is not read out', () => {
        const buttons = usableButtons(
            [OrderAction.Pay, OrderAction.Contact].map((action) => ({
                action,
                address: null,
                label: action,
            })),
            PLACES,
        );
        render(
            <WithQuery>
                <OrderButtonItems buttons={buttons} order={ORDER} />
            </WithQuery>,
        );
        for (const link of screen.getAllByRole('link')) {
            expect(link.querySelector('svg[aria-hidden]')).not.toBeNull();
        }
        expect(
            screen.getByRole('link', { name: OrderAction.Contact }),
        ).toBeTruthy();
    });

    it('asks before it cancels, and does nothing after no', async () => {
        show(OrderAction.Cancel, 'Annuleren');
        click('Annuleren');
        await screen.findByRole('alertdialog');
        answer('Terug');
        await waitFor(() => {
            expect(screen.queryByRole('alertdialog')).toBeNull();
        });
        expect(submits.submitCancel).not.toHaveBeenCalled();
    });

    it('cancels after a yes and shows the new state', async () => {
        const reload = vi
            .spyOn(window.location, 'reload')
            .mockImplementation(() => undefined);
        submits.submitCancel.mockResolvedValue({
            after: AfterPress.LookAgain,
        });
        show(OrderAction.Cancel, 'Annuleren');
        click('Annuleren');
        await screen.findByRole('alertdialog');
        answer('Bestelling annuleren');
        await waitFor(() => {
            expect(reload).toHaveBeenCalledOnce();
        });
        expect(submits.submitCancel).toHaveBeenCalledExactlyOnceWith(
            expect.objectContaining({ order: ORDER }),
        );
    });

    it('has a question and a form that need no scripts', () => {
        show(OrderAction.Cancel, 'Annuleren');
        const form = document.querySelector('details form');
        expect(form?.textContent).toContain('je afhaalmoment komt vrij');
        expect(form?.querySelector('button')?.type).toBe('submit');
    });

    it('says why nothing changed and keeps the key', async () => {
        submits.submitChange.mockResolvedValue({
            after: AfterPress.Stay,
            isUnknown: true,
            text: 'Er ging iets mis.',
        });
        show(OrderAction.Change, 'Bestelling wijzigen');
        for (const times of [1, 2]) {
            click('Bestelling wijzigen');
            await waitFor(() => {
                expect(messages).toHaveBeenCalledTimes(times);
            });
        }
        const keys = submits.submitChange.mock.calls.map(([{ key }]) => key);
        expect(keys[0]).toBe(keys[1]);
    });

    it('goes to the cart after opening it again', async () => {
        const assign = vi
            .spyOn(window.location, 'assign')
            .mockImplementation(() => undefined);
        submits.submitChange.mockResolvedValue({
            after: AfterPress.ToCart,
        });
        show(OrderAction.Change, 'Bestelling wijzigen');
        click('Bestelling wijzigen');
        await waitFor(() => {
            expect(assign).toHaveBeenCalledExactlyOnceWith('/winkelmandje/');
        });
    });
});
