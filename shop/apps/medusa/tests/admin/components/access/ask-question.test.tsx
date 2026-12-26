import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { askQuestion } from '../../../../src/admin/components/access/ask-question.tsx';

async function ask(): Promise<{ readonly answer: Promise<boolean> }> {
    let answer: Promise<boolean> = Promise.resolve(false);
    act(() => {
        answer = askQuestion({
            cancelText: 'Terug',
            confirmText: 'Annuleren',
            lines: ['Bestelling #1', 'Bestelling #2'],
            title: 'Bestellingen annuleren',
        });
    });
    await screen.findByRole('alertdialog');
    return { answer };
}

async function expectClosed(): Promise<void> {
    await waitFor(() => {
        expect(screen.queryByRole('alertdialog')).toBeNull();
    });
}

describe('a question in the dashboard', () => {
    it('has every line on its own line', async () => {
        const { answer } = await ask();
        const text = screen.getByText(/Bestelling #1/);
        expect(text.textContent).toBe('Bestelling #1\nBestelling #2');
        expect(text.className).toContain('whitespace-pre-line');
        fireEvent.click(screen.getByRole('button', { name: 'Annuleren' }));
        expect(await answer).toBe(true);
        await expectClosed();
    });

    it.each([
        [
            'the button',
            () =>
                fireEvent.click(screen.getByRole('button', { name: 'Terug' })),
        ],
        [
            'Escape',
            () => fireEvent.keyDown(document.body, { key: 'Escape' }),
        ],
    ])('is refused with %s', async (_name, leave) => {
        const { answer } = await ask();
        leave();
        expect(await answer).toBe(false);
        await expectClosed();
    });
});
