import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ConfirmDialog } from '~/components/confirm-dialog';

function ask(props: Partial<ComponentProps<typeof ConfirmDialog>> = {}) {
    const onClose = vi.fn();
    const onConfirm = vi.fn();
    render(
        <ConfirmDialog
            cancelLabel="Terug"
            confirmLabel="Verwijderen"
            description="Dit kun je niet ongedaan maken."
            onClose={onClose}
            onConfirm={onConfirm}
            open
            title="Verwijderen?"
            {...props}
        />,
    );
    return { onClose, onConfirm };
}

describe('a question in a window', () => {
    it('has a name, a description and the action first', () => {
        const { onConfirm } = ask();
        const question = screen.getByRole('alertdialog', {
            name: 'Verwijderen?',
        });
        const [first, second] = screen.getAllByRole('button');

        expect(question.getAttribute('aria-describedby')).toBe(
            screen.getByText('Dit kun je niet ongedaan maken.').id,
        );
        expect(first?.textContent).toBe('Verwijderen');
        expect(second?.textContent).toBe('Terug');
        fireEvent.click(screen.getByRole('button', { name: 'Verwijderen' }));
        expect(onConfirm).toHaveBeenCalledOnce();
    });

    it('closes with its second button', () => {
        const { onClose, onConfirm } = ask();
        fireEvent.click(screen.getByRole('button', { name: 'Terug' }));

        expect(onClose).toHaveBeenCalledOnce();
        expect(onConfirm).not.toHaveBeenCalled();
    });

    it('stays open while it is busy', () => {
        const { onClose } = ask({ isBusy: true });
        const action = screen.getByRole('button', { name: 'Even geduld' });
        fireEvent.click(screen.getByRole('button', { name: 'Terug' }));

        expect(action.getAttribute('aria-disabled')).toBe('true');
        expect(onClose).not.toHaveBeenCalled();
    });

    it('does not close when the second button is an answer too', () => {
        const onCancel = vi.fn();
        const { onClose } = ask({ onCancel });
        fireEvent.click(screen.getByRole('button', { name: 'Terug' }));

        expect(onCancel).toHaveBeenCalledOnce();
        expect(onClose).not.toHaveBeenCalled();
    });
});
