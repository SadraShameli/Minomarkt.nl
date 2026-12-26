import { LimitName } from '@minomarkt/shared/limits';
import { ProblemCode } from '@minomarkt/shared/problems';
import { PrivacyKind } from '@minomarkt/shared/values/people';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { OwnData } from '~/features/account/privacy/own-data';

const { showMessage, submitPrivacy } = vi.hoisted(() => ({
    showMessage: vi.fn(),
    submitPrivacy: vi.fn(),
}));

vi.mock('~/components/messages', () => ({ showMessage }));
vi.mock('~/features/account/privacy/actions', () => ({ submitPrivacy }));

const COPY = 'Vraag een kopie van je gegevens aan';

function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

afterEach(() => {
    vi.resetAllMocks();
});

describe('asking a copy', () => {
    it('says that a mail is on its way', async () => {
        submitPrivacy.mockResolvedValue({
            kind: PrivacyKind.Copy,
            waitsForOrders: false,
        });
        render(<OwnData customerId="cus_1" />);
        press(COPY);
        await screen.findByText(/Kijk in je e-mail/);
        expect(submitPrivacy).toHaveBeenCalledExactlyOnceWith({
            customerId: 'cus_1',
            kind: PrivacyKind.Copy,
        });
    });

    it('shows a refusal and leaves the button', async () => {
        submitPrivacy.mockResolvedValue({
            code: ProblemCode.TooManyAttempts,
            values: { limit: LimitName.SiteForm, waitSeconds: 60 },
        });
        render(<OwnData customerId="cus_1" />);
        press(COPY);
        await waitFor(() =>
            expect(showMessage).toHaveBeenCalledWith({
                kind: 'error',
                text: 'Te veel aanvragen. Probeer het later opnieuw.',
            }),
        );
        expect(screen.getByRole('button', { name: COPY })).toBeDefined();
    });
});

describe('removing the account', () => {
    it('asks first and says what stays', async () => {
        render(<OwnData customerId="cus_1" />);
        press('Account verwijderen');
        const question = await screen.findByRole('alertdialog');
        expect(question.textContent).toContain('7 jaar bewaren');
        press('Annuleren');
        expect(submitPrivacy).not.toHaveBeenCalled();
    });

    it('says that it waits for an open order', async () => {
        submitPrivacy.mockResolvedValue({
            kind: PrivacyKind.Erase,
            waitsForOrders: true,
        });
        render(<OwnData customerId="cus_1" />);
        press('Account verwijderen');
        await screen.findByRole('alertdialog');
        press('Stuur de link');
        await screen.findByText(/Er loopt nog een bestelling/);
    });
});
