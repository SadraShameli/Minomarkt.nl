import type { Account } from '@minomarkt/shared/shapes/account';
import { fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DetailsForm } from '~/features/account/details/details-form';

const mocks = vi.hoisted(() => ({
    keepDraft: vi.fn(),
    refresh: vi.fn(),
    showMessage: vi.fn(),
    submitDetails: vi.fn(),
    takeDraft: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock('~/components/messages', () => ({
    MessageType: { Error: 'error', Info: 'info', Success: 'success' },
    showMessage: mocks.showMessage,
}));
vi.mock('~/components/motion/enter', () => ({
    Enter: ({ children }: PropsWithChildren) => <div>{children}</div>,
}));
vi.mock('~/features/account/addresses/actions', () => ({
    searchAddress: vi.fn(),
}));
vi.mock('~/features/account/details/actions', () => ({
    submitDetails: mocks.submitDetails,
}));
vi.mock('~/features/account/form-draft', () => ({
    keepDraft: mocks.keepDraft,
    takeDraft: mocks.takeDraft,
}));

const ACCOUNT = {
    customerId: 'cus_1',
    displayName: 'Noor',
    email: 'noor@example.test',
    firstName: 'Noor',
    hasPassword: true,
    lastName: 'Verzonnen',
} as Account;

const input = (label: RegExp) => screen.getByLabelText<HTMLInputElement>(label);

function save(): void {
    fireEvent.click(
        screen.getByRole('button', { name: 'Wijzigingen opslaan' }),
    );
}

function show(): void {
    render(<DetailsForm account={ACCOUNT} address={null} hasSearch={false} />);
}

const reload = vi.fn();

beforeEach(() => {
    mocks.takeDraft.mockReturnValue(null);
    mocks.submitDetails.mockResolvedValue({ newEmail: null, result: 'done' });
    vi.stubGlobal('location', { reload });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('DetailsForm', () => {
    it('puts a fault of the shop under its own field and keeps the rest', async () => {
        mocks.submitDetails.mockResolvedValue({
            result: 'faults',
            texts: { currentPassword: 'Dit wachtwoord klopt niet.' },
        });
        show();
        fireEvent.change(input(/^Voornaam/), { target: { value: 'Sam' } });
        save();

        await screen.findByText('Dit wachtwoord klopt niet.');
        const password = input(/^Huidig wachtwoord/);
        expect(document.activeElement).toBe(password);
        expect(password.getAttribute('aria-invalid')).toBe('true');
        expect(input(/^Voornaam/).value).toBe('Sam');
    });

    it('shows the old email address until the new one is confirmed', async () => {
        const newEmail = 'anders@example.test';
        mocks.submitDetails.mockResolvedValue({ newEmail, result: 'done' });
        show();
        fireEvent.change(input(/^E.mailadres/), {
            target: { value: newEmail },
        });
        fireEvent.change(input(/^Huidig wachtwoord/), {
            target: { value: 'invented' },
        });
        save();

        const text: unknown = expect.stringContaining(newEmail);
        await vi.waitFor(() => {
            expect(mocks.showMessage).toHaveBeenCalledWith(
                expect.objectContaining({
                    kind: 'info',
                    stays: true,
                    text,
                }),
            );
        });
        expect(input(/^E.mailadres/).value).toBe('noor@example.test');
        expect(input(/^Huidig wachtwoord/).value).toBe('');
    });

    it('gives back what was typed before signing in again', () => {
        mocks.takeDraft.mockReturnValue({ firstName: 'Sam' });
        show();

        expect(input(/^Voornaam/).value).toBe('Sam');
        expect(input(/^Achternaam/).value).toBe('Verzonnen');
    });

    it('keeps what was typed when the session has ended', async () => {
        mocks.submitDetails.mockResolvedValue({ result: 'signed-out' });
        show();
        fireEvent.change(input(/^Voornaam/), { target: { value: 'Sam' } });
        save();

        await vi.waitFor(() => {
            expect(reload).toHaveBeenCalledTimes(1);
        });
        expect(mocks.keepDraft).toHaveBeenCalledWith(
            { address: '/account/bewerken/', customerId: 'cus_1' },
            expect.objectContaining({ firstName: 'Sam' }),
        );
    });
});
