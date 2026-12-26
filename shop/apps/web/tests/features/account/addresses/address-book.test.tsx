import { ProblemCode } from '@minomarkt/shared/problems';
import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AddressBook } from '~/features/account/addresses/address-book';

const {
    refresh,
    searchAddress,
    showMessage,
    submitAddress,
    submitDefaultAddress,
    submitRemovedAddress,
} = vi.hoisted(() => ({
    refresh: vi.fn(),
    searchAddress: vi.fn(),
    showMessage: vi.fn(),
    submitAddress: vi.fn(),
    submitDefaultAddress: vi.fn(),
    submitRemovedAddress: vi.fn(),
}));

vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }));
vi.mock('~/components/messages', () => ({
    MessageType: { Error: 'error', Info: 'info', Success: 'success' },
    showMessage,
}));
vi.mock('~/features/account/frame/actions', () => ({
    endSession: vi.fn(),
    signOut: vi.fn(),
}));
vi.mock('~/features/account/addresses/actions', () => ({
    searchAddress,
    submitAddress,
    submitDefaultAddress,
    submitRemovedAddress,
}));

const HOME: MedusaAddress = {
    address_1: 'Voorbeeldstraat',
    address_2: '12',
    address_name: 'Thuis',
    city: 'Voorbeeldstad',
    company: null,
    country_code: 'nl',
    first_name: 'Sam',
    id: 'addr_1',
    is_default_shipping: true,
    last_name: 'Voorbeeld',
    phone: null,
    postal_code: '1234AB',
};
const WORK: MedusaAddress = {
    ...HOME,
    address_name: 'Werk',
    id: 'addr_2',
    is_default_shipping: false,
};

function show(changes: Partial<ComponentProps<typeof AddressBook>> = {}): void {
    render(
        <AddressBook
            addresses={[HOME, WORK]}
            customerId="cus_1"
            emptyPicture={null}
            startForm={null}
            {...changes}
        />,
    );
}

function press(name: string): void {
    fireEvent.click(screen.getByRole('button', { name }));
}

function fill(label: RegExp, value: string): void {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

afterEach(() => {
    vi.resetAllMocks();
    window.sessionStorage.clear();
});

describe('the cards', () => {
    it('asks before it removes, in the card itself', async () => {
        submitRemovedAddress.mockResolvedValue({ received: true });
        show();
        press('Verwijder adres: Werk');
        expect(document.activeElement?.textContent).toBe('Annuleren');
        press('Annuleren');
        expect(submitRemovedAddress).not.toHaveBeenCalled();
        press('Verwijder adres: Werk');
        press('Verwijderen');
        await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
        expect(submitRemovedAddress).toHaveBeenCalledExactlyOnceWith({
            addressId: 'addr_2',
            customerId: 'cus_1',
        });
        expect(showMessage).toHaveBeenCalledWith({
            kind: 'info',
            text: 'Adres verwijderd.',
        });
    });

    it('offers to make only another address the default', async () => {
        submitDefaultAddress.mockResolvedValue({ received: true });
        show();
        expect(
            screen.queryByRole('button', {
                name: 'Maak Thuis het standaardadres',
            }),
        ).toBeNull();
        press('Maak Werk het standaardadres');
        await waitFor(() =>
            expect(showMessage).toHaveBeenCalledWith({
                kind: 'success',
                text: 'Standaardadres bijgewerkt.',
            }),
        );
    });

    it('saves nothing for another account', async () => {
        submitDefaultAddress.mockResolvedValue({ isAnotherCustomer: true });
        show();
        press('Maak Werk het standaardadres');
        await waitFor(() =>
            expect(showMessage).toHaveBeenCalledWith({
                kind: 'error',
                text: 'Je bent intussen met een ander account ingelogd. Er is niets opgeslagen.',
            }),
        );
        expect(refresh).not.toHaveBeenCalled();
    });

    it('invites when there are none', () => {
        show({ addresses: [] });
        expect(
            screen.getByRole('heading', { name: 'Nog geen adressen' }),
        ).toBeDefined();
        press('Nieuw adres');
        expect(
            screen.getByRole('heading', { name: 'Nieuw adres' }),
        ).toBeDefined();
    });
});

describe('the form', () => {
    it('fills in street and place, which can still be changed', async () => {
        searchAddress.mockResolvedValue({
            city: 'Voorbeeldstad',
            street: 'Zoekstraat',
        });
        show({ startForm: { addressId: null } });
        fill(/Postcode/, '1234 AB');
        fill(/Nummer/, '12a');
        await screen.findByDisplayValue('Zoekstraat');
        expect(searchAddress).toHaveBeenCalledExactlyOnceWith({
            addition: 'a',
            number: '12',
            postcode: '1234 AB',
        });
        fill(/Straat/, 'Andere straat');
        expect(screen.getByDisplayValue('Andere straat')).toBeDefined();
    });

    it('works when the search does not', async () => {
        searchAddress.mockResolvedValue({
            code: ProblemCode.PostcodeUnavailable,
            values: {},
        });
        submitAddress.mockResolvedValue({ received: true });
        show({ startForm: { addressId: null } });
        fill(/Postcode/, '1234 AB');
        fill(/Nummer/, '12');
        await screen.findByText(
            'Adressen zoeken werkt nu niet. Vul je straat en plaats zelf in.',
        );
        fill(/Straat/, 'Voorbeeldstraat');
        fill(/Plaats/, 'Voorbeeldstad');
        press('Adres opslaan');
        await waitFor(() =>
            expect(showMessage).toHaveBeenCalledWith({
                kind: 'success',
                text: 'Adres opgeslagen.',
            }),
        );
        expect(
            screen.getByRole('heading', { name: 'Mijn adressen' }),
        ).toBeDefined();
    });

    it('does not search again for an address that is only opened', async () => {
        show({ startForm: { addressId: 'addr_1' } });
        await screen.findByDisplayValue('1234 AB');
        await new Promise((resolve) => setTimeout(resolve, 600));
        expect(searchAddress).not.toHaveBeenCalled();
    });

    it('keeps what was typed when the session ended', async () => {
        const assign = vi
            .spyOn(window.location, 'assign')
            .mockImplementation(() => undefined);
        submitAddress.mockResolvedValue({
            code: ProblemCode.NotAllowed,
            values: {},
        });
        show({ startForm: { addressId: 'addr_1' } });
        fill(/Straat/, 'Nieuwe straat');
        press('Wijzigingen opslaan');
        await waitFor(() =>
            expect(assign).toHaveBeenCalledWith(
                '/account/adres/?bewerk=addr_1',
            ),
        );
        expect(window.sessionStorage.getItem('mino-form-draft')).toContain(
            'Nieuwe straat',
        );
    });

    it('brings back what was typed', async () => {
        window.sessionStorage.setItem(
            'mino-form-draft',
            JSON.stringify({
                address: '/account/adres/?bewerk=addr_1',
                customerId: 'cus_1',
                keptAt: Date.now(),
                values: { street: 'Bewaarde straat' },
            }),
        );
        show({ startForm: { addressId: 'addr_1' } });
        await screen.findByDisplayValue('Bewaarde straat');
        expect(screen.getByDisplayValue('Voorbeeldstad')).toBeDefined();
    });
});
