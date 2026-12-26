import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { AmountField } from '~/features/menu/amount-field';

function Field({
    most,
    onChange,
    start = 1,
}: {
    readonly most?: number;
    readonly onChange?: (amount: number) => void;
    readonly start?: number;
}) {
    const [amount, setAmount] = useState(start);
    return (
        <AmountField
            amount={amount}
            most={most}
            onChange={(next) => {
                setAmount(next);
                onChange?.(next);
            }}
        />
    );
}

const input = () => screen.getByRole('spinbutton', { name: 'Aantal' });
const button = (name: string) => screen.getByRole('button', { name });

describe('AmountField', () => {
    it('goes up and down and stops at 1', () => {
        render(<Field />);
        expect(button('Verlagen')).toBeDisabled();

        fireEvent.click(button('Verhogen'));
        expect(input()).toHaveValue(2);
        fireEvent.click(button('Verlagen'));
        expect(input()).toHaveValue(1);
    });

    it('moves the focus on when a button reaches its limit', () => {
        render(<Field most={2} />);
        button('Verhogen').focus();

        fireEvent.click(button('Verhogen'));

        expect(button('Verhogen')).toBeDisabled();
        expect(button('Verlagen')).toHaveFocus();
    });

    it.each([
        ['250', 99],
        ['0', 1],
        ['', 1],
        ['4', 4],
    ])('keeps a typed "%s" within the limits', (typed, kept) => {
        const onChange = vi.fn();
        render(<Field onChange={onChange} start={5} />);

        fireEvent.change(input(), { target: { value: typed } });
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.blur(input());

        expect(onChange).toHaveBeenCalledExactlyOnceWith(kept);
        expect(input()).toHaveValue(kept);
    });
});
