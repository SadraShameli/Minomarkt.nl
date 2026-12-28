import { fireEvent } from '@testing-library/react';

export function submitFormOf(field: HTMLElement): void {
    const form = field.closest('form');
    if (form === null) {
        throw new Error('The field stands outside a form.');
    }
    fireEvent.submit(form);
}
