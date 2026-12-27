import { act, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    CardFields,
    type CardFieldsHandle,
} from '~/features/order/pay/card-fields';
import type {
    CardFieldChange,
    CardToken,
} from '~/features/order/pay/mollie-script';

const { askToken, leave, mount, openCardForm } = vi.hoisted(() => ({
    askToken: vi.fn<() => Promise<CardToken>>(),
    leave: vi.fn(),
    mount: vi.fn(),
    openCardForm: vi.fn(),
}));

vi.mock('~/features/order/pay/mollie-script', async (original) => ({
    ...(await original<object>()),
    openCardForm,
}));

const SETTINGS = { profileId: 'pfl_example', testMode: true };

async function show(isShown: boolean, onUnavailable = vi.fn()) {
    const ref = createRef<CardFieldsHandle>();
    const fields = (shown: boolean) => (
        <CardFields
            isShown={shown}
            onUnavailable={onUnavailable}
            ref={ref}
            settings={SETTINGS}
        />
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
        expect(openCardForm).toHaveBeenCalledWith(SETTINGS);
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
});
