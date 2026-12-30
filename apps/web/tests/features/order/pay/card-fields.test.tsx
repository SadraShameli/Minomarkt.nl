import { Locale } from '@minomarkt/shared/values/locale';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { act, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    CardFields,
    type CardFieldsHandle,
} from '~/features/order/pay/card-fields';
import { cardUnavailable } from '~/features/order/pay/card-unavailable';
import type {
    CardFieldChange,
    CardToken,
} from '~/features/order/pay/mollie-script';
import { messagesIn } from '~/lib/i18n/messages';

const { askToken, leave, mount, openCardForm } = vi.hoisted(() => ({
    askToken: vi.fn<() => Promise<CardToken>>(),
    leave: vi.fn(),
    mount: vi.fn(),
    openCardForm: vi.fn(),
}));

vi.mock('~/features/order/pay/card-unavailable', () => ({
    cardUnavailable: vi.fn(async () => undefined),
}));

vi.mock('~/features/order/pay/mollie-script', async (original) => ({
    ...(await original<object>()),
    openCardForm,
}));

const SETTINGS = { profileId: 'pfl_example', testMode: true };

async function show(
    isShown: boolean,
    onUnavailable = vi.fn(),
    locale: Locale = Locale.Dutch,
) {
    const ref = createRef<CardFieldsHandle>();
    const fields = (shown: boolean) =>
        withMessages(
            locale,
            <CardFields
                isShown={shown}
                onUnavailable={onUnavailable}
                ref={ref}
                settings={SETTINGS}
            />,
        );
    const view = render(fields(isShown));
    await act(async () => undefined);
    return {
        ...view,
        ref,
        change: async (shown: boolean) => {
            await act(async () => view.rerender(fields(shown)));
        },
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('reportError', vi.fn());
    mount.mockReturnValue(leave);
    openCardForm.mockResolvedValue({ askToken, mount });
});

describe('the card fields', () => {
    it('ask nothing of Mollie before card is chosen', async () => {
        const { change } = await show(false);
        expect(openCardForm).not.toHaveBeenCalled();
        await change(true);
        expect(openCardForm).toHaveBeenCalledWith(SETTINGS, Locale.Dutch);
    });

    it('stay when another way is chosen, with what was typed', async () => {
        const { change } = await show(true);
        await change(false);
        await change(true);
        expect(mount).toHaveBeenCalledOnce();
        expect(leave).not.toHaveBeenCalled();
    });

    it('hold no field of our own', async () => {
        const { container } = await show(true);
        expect(container.querySelector('input')).toBeNull();
        expect(screen.getAllByRole('group')).toHaveLength(4);
    });

    it('tell when card is not possible', async () => {
        openCardForm.mockRejectedValue(new Error('No script'));
        const onUnavailable = vi.fn();
        const { ref } = await show(true, onUnavailable);
        expect(onUnavailable).toHaveBeenCalledOnce();
        expect(cardUnavailable).toHaveBeenCalledExactlyOnceWith();
        expect(await act(() => ref.current?.askToken())).toEqual({
            fault: 'Betalen met kaart lukt nu niet. Kies een andere manier.',
            token: null,
        });
    });

    it('read out a mistake once a field was left or asked', async () => {
        const { ref } = await show(true);
        const tell = mount.mock.calls[0]?.[1] as (
            change: CardFieldChange,
        ) => void;
        const fault = 'Vul je kaartnummer in';
        act(() => tell({ fault, field: 'cardNumber', isTouched: false }));
        expect(screen.queryByRole('alert')).toBeNull();
        askToken.mockResolvedValue({ fault, token: null });
        await act(async () => {
            await ref.current?.askToken();
        });
        expect(screen.getByRole('alert').textContent).toBe(fault);
    });

    it('use our own words in a language that Mollie does not speak', async () => {
        const { ref } = await show(true, vi.fn(), Locale.Ukrainian);
        const tell = mount.mock.calls[0]?.[1] as (
            change: CardFieldChange,
        ) => void;
        const fault = 'Enter your card number';
        act(() => tell({ fault, field: 'cardNumber', isTouched: true }));
        const { card } = messagesIn(Locale.Ukrainian).order.pay;
        expect(screen.getByRole('alert').textContent).toBe(card.checkField);
        askToken.mockResolvedValue({ fault, token: null });
        expect(await act(() => ref.current?.askToken())).toEqual({
            fault: card.check,
            token: null,
        });
    });

    it('shows a local error when tokenization fails', async () => {
        const { ref } = await show(true);
        askToken.mockRejectedValueOnce(new Error('tkn_invented'));
        expect(await act(() => ref.current?.askToken())).toEqual({
            fault: 'Betalen met kaart lukt nu niet. Kies een andere manier.',
            token: null,
        });
        expect(cardUnavailable).toHaveBeenCalledExactlyOnceWith();
        expect(reportError).not.toHaveBeenCalled();
    });

    it('ask to check the card when Mollie gives no reason', async () => {
        const { ref } = await show(true);
        askToken.mockResolvedValue({ fault: null, token: null });
        expect(await act(() => ref.current?.askToken())).toEqual({
            fault: 'Controleer je kaartgegevens en probeer het opnieuw.',
            token: null,
        });
    });
});
