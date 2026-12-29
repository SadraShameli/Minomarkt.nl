import { ProblemCode } from '@minomarkt/shared/problems';
import type { Account } from '@minomarkt/shared/shapes/account';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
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
vi.mock('~/features/account/server/actions', () => ({
    submitDetails: mocks.submitDetails,
}));
vi.mock('~/features/account/form-draft', () => ({
    keepDraft: mocks.keepDraft,
    takeDraft: mocks.takeDraft,
    useDraftKeeper: () => ({ current: null }),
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
    render(<DetailsForm account={ACCOUNT} address={null} hasSearch={false} />, {
        wrapper: WithQuery,
    });
}

const reload = vi.fn();

beforeEach(() => {
    mocks.takeDraft.mockReturnValue(null);
    mocks.submitDetails.mockResolvedValue({
        emailProblem: null,
        newEmail: null,
    });
    vi.stubGlobal('location', { reload });
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetAllMocks();
});

describe('DetailsForm', () => {
    it('puts a fault of the shop under its own field and keeps the rest', async () => {
        mocks.submitDetails.mockResolvedValue({
            emailProblem: { code: ProblemCode.WrongPassword, values: {} },
            newEmail: 'anders@example.test',
        });
        show();
        fireEvent.change(input(/^Voornaam/), { target: { value: 'Sam' } });
        save();

        await screen.findByText(
            'Dit wachtwoord klopt niet. Probeer het opnieuw.',
        );
        const password = input(/^Huidig wachtwoord/);
        expect(document.activeElement).toBe(password);
        expect(password.getAttribute('aria-invalid')).toBe('true');
        expect(input(/^Voornaam/).value).toBe('Sam');
    });

    it.each([
        [
            'details_missing',
            'Vul je huidige wachtwoord in om je e-mailadres te wijzigen.',
        ],
        ['invalid_email', 'Vul een geldig e-mailadres in.'],
        [
            'address_in_use',
            'Dit e-mailadres hoort al bij een ander account. Je e-mailadres is niet gewijzigd.',
        ],
    ])('explains %s under its field', async (code, text) => {
        mocks.submitDetails.mockResolvedValue({
            emailProblem: { code, values: {} },
            newEmail: 'anders@example.test',
        });
        show();
        save();
        expect(await screen.findByText(text)).toBeTruthy();
        expect(mocks.showMessage).not.toHaveBeenCalled();
    });

    it('says that the mail could not go out', async () => {
        mocks.submitDetails.mockResolvedValue({
            emailProblem: { code: ProblemCode.Busy, values: {} },
            newEmail: 'anders@example.test',
        });
        show();
        save();
        await vi.waitFor(() => {
            expect(mocks.showMessage).toHaveBeenCalledWith({
                kind: 'error',
                text: 'We konden de bevestigingsmail niet versturen. Je e-mailadres is niet gewijzigd. Probeer het later opnieuw.',
            });
        });
    });

    it('shows the old email address until the new one is confirmed', async () => {
        const newEmail = 'anders@example.test';
        mocks.submitDetails.mockResolvedValue({
            emailProblem: null,
            newEmail,
        });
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
        mocks.submitDetails.mockResolvedValue({
            code: ProblemCode.NotAllowed,
            values: {},
        });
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

it('is not left with a changed name without a question', async () => {
    const closesAtOnce = (): boolean =>
        window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    show();
    expect(closesAtOnce()).toBe(true);
    fireEvent.input(input(/^Voornaam/), { target: { value: 'Sam' } });
    await act(() => vi.dynamicImportSettled());
    expect(closesAtOnce()).toBe(false);
});
