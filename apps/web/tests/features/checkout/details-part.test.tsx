import { zodResolver } from '@hookform/resolvers/zod';
import { isPhone } from '@minomarkt/shared/phone';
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

import { useShopWords } from '~/components/problem-text/shop-words';
import { DetailsPart } from '~/features/checkout/details-part';
import { type CheckoutEntry, checkoutEntry } from '~/features/checkout/schema';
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
        },
        mode: 'onTouched',
        resolver: zodResolver(checkoutEntry(useShopWords(), isPhone)),
    });
    return (
        <FormProvider {...form}>
            <DetailsPart
                accountEmail={accountEmail}
                addresses={addresses}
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

    it('names the address of an account instead of a field', () => {
        render(<Part accountEmail="noor@example.test" />);
        expect(screen.queryByLabelText(/E-mailadres/)).toBeNull();
        expect(screen.getByText('noor@example.test')).toBeTruthy();
        expect(screen.getByText(/^Je bevestiging gaat naar/)).toBeTruthy();
    });

    it('promises no confirmation to an account when none goes out', () => {
        render(
            <Part
                accountEmail="noor@example.test"
                waysToConfirm={{ confirmsByMail: false, confirmsBySms: false }}
            />,
        );
        expect(
            screen.getByText(/^Berichten over je bestelling gaan naar/),
        ).toBeTruthy();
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
        expect(screen.getByLabelText<HTMLInputElement>(/Voornaam/).value).toBe(
            '',
        );
        expect(saver.choose).toHaveBeenCalledWith({
            firstName: '',
            lastName: '',
            phone: '',
        });
    });
});
