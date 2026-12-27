import { zodResolver } from '@hookform/resolvers/zod';
import type { ConfirmationWays } from '@minomarkt/shared/shapes/site-settings';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import type { ReactNode } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DetailsPart } from '~/features/checkout/details-part';
import { CheckoutEntry } from '~/features/checkout/schema';
import type { SavedAddress } from '~/features/checkout/start-contact';

vi.mock('~/features/checkout/checkout-parts', () => ({
    CheckoutSection: ({ children }: { children: ReactNode }) => children,
}));

const saver = { choose: vi.fn(), saveNow: vi.fn(), type: vi.fn() };
const HOME: SavedAddress = {
    firstName: 'Noor',
    id: 'home',
    isDefault: true,
    lastName: 'Voorbeeld',
    lines: ['Voorbeeldstraat 1'],
    phone: '0200001234',
    title: 'Thuis',
};

function Part({
    accountEmail = null,
    addresses = [],
    waysToConfirm = { confirmsByMail: true, confirmsBySms: false },
}: {
    accountEmail?: string | null;
    addresses?: SavedAddress[];
    waysToConfirm?: ConfirmationWays;
}) {
    const form = useForm<CheckoutEntry>({
        defaultValues: {
            email: '',
            firstName: 'Noor',
            lastName: 'Voorbeeld',
            note: '',
            phone: '0200001234',
            pickup: null,
            pickupConfirmed: false,
            reviewRefused: false,
        },
        mode: 'onTouched',
        resolver: zodResolver(CheckoutEntry),
    });
    return (
        <FormProvider {...form}>
            <DetailsPart
                accountEmail={accountEmail}
                addresses={addresses}
                mayAskReview
                saver={saver}
                waysToConfirm={waysToConfirm}
            />
        </FormProvider>
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    saver.saveNow.mockResolvedValue(null);
});

describe('DetailsPart', () => {
    it('opens the right keyboard and lets the browser fill in', () => {
        render(<Part />);
        const phone = screen.getByLabelText<HTMLInputElement>(/Telefoon/);
        const email = screen.getByLabelText<HTMLInputElement>(/E-mailadres/);
        expect([phone.type, phone.autocomplete]).toEqual(['tel', 'tel']);
        expect([email.type, email.autocomplete]).toEqual(['email', 'email']);
    });

    it.each([
        [true, false, /^Voor je bevestiging\..*geen berichten.*de link/],
        [true, true, /^Voor je bevestiging\..*dan krijg je een sms/],
        [false, true, /^Voor berichten over je bestelling\..*een sms/],
    ])('promises only what goes out: %s, %s', (byMail, bySms, words) => {
        const waysToConfirm = {
            confirmsByMail: byMail,
            confirmsBySms: bySms,
        };
        render(<Part waysToConfirm={waysToConfirm} />);
        expect(screen.getByText(words)).toBeTruthy();
    });

    it('keeps a letter at once and saves when the field is left', async () => {
        render(<Part />);
        const phone = screen.getByLabelText(/Telefoon/);
        fireEvent.change(phone, { target: { value: '12' } });
        expect(saver.type).toHaveBeenCalledWith({ phone: '12' });
        expect(saver.saveNow).not.toHaveBeenCalled();
        fireEvent.blur(phone);
        await waitFor(() => expect(saver.saveNow).toHaveBeenCalledOnce());
        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toContain('geldig telefoonnummer');
        expect(phone.getAttribute('aria-describedby')).toContain(alert.id);
    });

    it('shows the review notice only with an address that is right', async () => {
        render(<Part />);
        expect(screen.queryByText(/beoordeling/)).toBeNull();
        await act(async () => {
            fireEvent.change(screen.getByLabelText(/E-mailadres/), {
                target: { value: 'gast@example.test' },
            });
        });
        expect(saver.choose).toHaveBeenCalledWith({ reviewNoticeShown: true });
        fireEvent.click(screen.getByRole('checkbox', { name: 'Liever niet' }));
        expect(saver.choose).toHaveBeenCalledWith({ reviewRefused: true });
    });

    it('names the address of an account instead of a field', () => {
        render(<Part accountEmail="noor@example.test" />);
        expect(screen.queryByLabelText(/E-mailadres/)).toBeNull();
        expect(screen.getByText('noor@example.test')).toBeTruthy();
    });

    it('chooses the address that is filled in and can empty it', async () => {
        render(<Part addresses={[HOME]} />);
        expect(
            screen
                .getByRole('radio', { name: /Thuis/ })
                .getAttribute('aria-checked'),
        ).toBe('true');
        await act(async () => {
            fireEvent.click(screen.getByRole('radio', { name: 'Ander adres' }));
        });
        expect(
            screen.getByLabelText<HTMLInputElement>(/Voornaam/).value,
        ).toBe('');
        expect(saver.choose).toHaveBeenCalledWith({
            firstName: '',
            lastName: '',
            phone: '',
        });
    });
});
