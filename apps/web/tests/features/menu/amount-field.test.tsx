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

const input = () =>
    screen.getByRole<HTMLInputElement>('spinbutton', { name: 'Aantal' });
const button = (name: string) =>
    screen.getByRole<HTMLButtonElement>('button', { name });

describe('AmountField', () => {
    it('goes up and down and stops at 1', () => {
        render(<Field />);
        expect(button('Verlagen').disabled).toBe(true);

        fireEvent.click(button('Verhogen'));
        expect(input().value).toBe('2');
        fireEvent.click(button('Verlagen'));
        expect(input().value).toBe('1');
    });

    it('moves the focus on when a button reaches its limit', () => {
        render(<Field most={2} />);
        button('Verhogen').focus();

        fireEvent.click(button('Verhogen'));

        expect(button('Verhogen').disabled).toBe(true);
        expect(document.activeElement).toBe(button('Verlagen'));
    });

    it('does not reopen an edit handed over after blur', () => {
        const onChange = vi.fn();
        const { rerender } = render(
            <AmountField amount={1} onChange={onChange} />,
        );
        input().focus();
        fireEvent.change(input(), { target: { value: '21' } });
        input().blur();
        input().value = '';
        fireEvent.input(input(), { target: { value: '21' } });
        rerender(<AmountField amount={21} onChange={onChange} />);
        rerender(<AmountField amount={1} onChange={onChange} />);
        expect(input().value).toBe('1');
        expect(onChange).toHaveBeenCalledExactlyOnceWith(21);
    });

    it.each([
        ['250', 99],
        ['0', 1],
        ['', 1],
        ['4', 4],
    ])('keeps a typed "%s" within the limits', (typed, kept) => {
        const onChange = vi.fn();
        render(<Field onChange={onChange} start={5} />);

        input().focus();
        fireEvent.change(input(), { target: { value: typed } });
        expect(onChange).not.toHaveBeenCalled();
        fireEvent.blur(input());

        expect(onChange).toHaveBeenCalledExactlyOnceWith(kept);
        expect(input().value).toBe(String(kept));
    });
});
