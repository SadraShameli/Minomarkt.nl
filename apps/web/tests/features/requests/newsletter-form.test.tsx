import { SignupState } from '@minomarkt/shared/values/requests';
import { fireEvent, render, screen } from '@testing-library/react';
import { type Ref, useImperativeHandle } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HumanCheckHandle } from '~/components/human-check/human-check';
import { NewsletterForm } from '~/features/requests';
import { TRAP_FIELD } from '~/features/requests/form-names';

const mocks = vi.hoisted(() => ({
    measureFormError: vi.fn(),
    measureGenerateLead: vi.fn(),
    showMessage: vi.fn(),
    submitRequest: vi.fn(),
}));

vi.mock('~/components/messages', () => ({
    MessageSource: { Form: 'form' },
    MessageType: { Error: 'error' },
    replaceMessages: vi.fn(),
    showMessage: mocks.showMessage,
}));
vi.mock('~/features/measuring', () => ({
    measureFormError: mocks.measureFormError,
    measureGenerateLead: mocks.measureGenerateLead,
}));
vi.mock('~/features/requests/send-request', () => ({
    submitRequest: mocks.submitRequest,
    submitWithoutScripts: vi.fn(),
}));
vi.mock('~/components/human-check/human-check', () => ({
    HumanCheck: ({ ref }: { ref: Ref<HumanCheckHandle> }) => {
        useImperativeHandle(ref, () => ({
            start: () => undefined,
            takeToken: async () => 'proof',
        }));
        return null;
    },
}));

const field = () => screen.getByLabelText<HTMLInputElement>(/E-mailadres/);

function signUp(email: string): void {
    render(<NewsletterForm />);
    fireEvent.change(field(), { target: { value: email } });
    fireEvent.click(screen.getByRole('button', { name: 'Aanmelden' }));
}

beforeEach(() => {
    mocks.submitRequest.mockResolvedValue({ state: SignupState.Confirming });
});

afterEach(() => {
    vi.resetAllMocks();
});

describe('NewsletterForm', () => {
    it('keeps the letters and the focus when the rest of it arrives', async () => {
        render(<NewsletterForm />);
        const plain = field();
        plain.focus();
        fireEvent.change(plain, { target: { value: 'gast' } });

        await vi.waitFor(() => {
            expect(field()).not.toBe(plain);
        });
        expect(field().value).toBe('gast');
        expect(document.activeElement).toBe(field());
        expect(mocks.submitRequest).not.toHaveBeenCalled();
    });

    it('sends the address and says that a mail follows', async () => {
        signUp('gast@example.test');

        await screen.findByText(/^Bijna klaar!/);
        expect(mocks.submitRequest).toHaveBeenCalledExactlyOnceWith({
            answers: { email: 'gast@example.test' },
            form: 'newsletter',
            proof: 'proof',
            trap: '',
        });
        expect(mocks.measureGenerateLead).toHaveBeenCalledExactlyOnceWith({
            form: 'newsletter',
            title: 'newsletter',
        });
    });

    it('sends what a robot filled in before the rest arrived', async () => {
        const { container } = render(<NewsletterForm />);
        const trap = container.querySelector<HTMLInputElement>(
            `[name="${TRAP_FIELD}"]`,
        );
        fireEvent.change(field(), { target: { value: 'gast@example.test' } });
        if (trap) {
            trap.value = 'https://spam.example.test';
        }
        fireEvent.click(screen.getByRole('button', { name: 'Aanmelden' }));

        await vi.waitFor(() => {
            expect(mocks.submitRequest).toHaveBeenCalledWith(
                expect.objectContaining({ trap: 'https://spam.example.test' }),
            );
        });
    });

    it('says that the mail comes later on a busy day', async () => {
        mocks.submitRequest.mockResolvedValue({ state: SignupState.Pending });
        signUp('gast@example.test');

        await screen.findByText(/Op een drukke dag is dat morgen\.$/);
    });

    it.each([
        ['', 'E-mailadres is een verplicht veld.'],
        ['gast', 'Vul een geldig e-mailadres in.'],
    ])('explains the mistake in "%s"', async (email, text) => {
        signUp(email);

        await screen.findByText(text);
        expect(document.activeElement).toBe(field());
        expect(mocks.submitRequest).not.toHaveBeenCalled();
    });

    it('keeps the address when signing up failed', async () => {
        mocks.submitRequest.mockResolvedValue({ state: SignupState.Failed });
        signUp('gast@example.test');

        await vi.waitFor(() => {
            expect(mocks.showMessage).toHaveBeenCalledWith(
                expect.objectContaining({
                    text: 'Aanmelden is niet gelukt. Probeer het later opnieuw.',
                }),
            );
        });
        expect(field().value).toBe('gast@example.test');
    });
});
