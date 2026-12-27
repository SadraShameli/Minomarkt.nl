import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
    FormEmailField,
    FormPasswordField,
    FormTextField,
} from '~/components/form-fields';

describe('a text field of a form', () => {
    it('shows a star that is not read out, and says it is required', () => {
        render(<FormTextField error={undefined} isRequired label="Naam" />);
        const field = screen.getByLabelText(/^Naam/);

        expect(field.getAttribute('aria-required')).toBe('true');
        expect(screen.getByText('*').getAttribute('aria-hidden')).toBe('true');
    });

    it('follows the direction of what is typed, but not for an address', () => {
        render(
            <>
                <FormTextField error={undefined} label="Naam" />
                <FormEmailField error={undefined} label="E-mail" />
            </>,
        );
        expect(screen.getByLabelText('Naam').getAttribute('dir')).toBe('auto');
        expect(screen.getByLabelText(/^E-mail/).getAttribute('dir')).toBe(
            'ltr',
        );
    });

    it('may be required without a star', () => {
        render(<FormTextField aria-required error={undefined} label="Naam" />);

        expect(
            screen.getByLabelText('Naam').getAttribute('aria-required'),
        ).toBe('true');
        expect(screen.queryByText('*')).toBeNull();
    });

    it('tells the hint first, then the fault, and keeps a note last', () => {
        const { rerender } = render(
            <FormTextField error={null} hint="Uitleg" label="Naam" />,
        );
        const field = screen.getByLabelText('Naam');
        const hint = screen.getByText('Uitleg');
        expect(field.getAttribute('aria-describedby')).toBe(hint.id);
        expect(screen.queryByRole('alert')).toBeNull();

        rerender(
            <FormTextField
                error="Vul je naam in."
                hint="Uitleg"
                label="Naam"
                note={<p>Naschrift</p>}
            />,
        );
        const fault = screen.getByRole('alert');
        expect(field.getAttribute('aria-invalid')).toBe('true');
        expect(field.getAttribute('aria-describedby')).toBe(
            `${hint.id} ${fault.id}`,
        );
        expect(fault.nextElementSibling?.textContent).toBe('Naschrift');
    });
});

describe('an email field', () => {
    it('leaves the check and the autofill to the form', () => {
        render(<FormEmailField autoComplete="username" error={undefined} />);
        const field = screen.getByLabelText(/^E-mailadres/);

        expect(field.getAttribute('type')).toBe('text');
        expect(field.getAttribute('inputmode')).toBe('email');
        expect(field.getAttribute('autocomplete')).toBe('username');
    });
});

describe('a password field', () => {
    it('shows and hides what is typed', () => {
        render(<FormPasswordField error={undefined} label="Wachtwoord" />);
        const field = screen.getByLabelText('Wachtwoord');
        expect(field.getAttribute('type')).toBe('password');

        fireEvent.click(screen.getByRole('button', { name: /^Toon/ }));
        expect(field.getAttribute('type')).toBe('text');

        fireEvent.click(screen.getByRole('button', { name: /^Verberg/ }));
        expect(field.getAttribute('type')).toBe('password');
    });
});
