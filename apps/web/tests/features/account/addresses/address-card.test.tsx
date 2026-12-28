import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import { answered } from '@minomarkt/web/tests/answered';
import { WithQuery } from '@minomarkt/web/tests/with-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AddressCard } from '~/features/account/addresses/address-card';
import { createQueryClient } from '~/lib/query/query-client';
import { queryKeys } from '~/lib/query/query-keys';

const mocks = vi.hoisted(() => ({
    showMessage: vi.fn(),
    submitDefault: vi.fn(),
    submitRemoval: vi.fn(),
}));

vi.mock('~/components/messages', () => ({
    MessageType: { Error: 'error', Info: 'info', Success: 'success' },
    showMessage: mocks.showMessage,
}));
vi.mock('~/components/motion/enter', () => ({
    Enter: ({ children }: PropsWithChildren) => (
        <div data-testid="card">{children}</div>
    ),
}));
vi.mock('~/features/account/addresses/actions', () => ({
    submitDefault: mocks.submitDefault,
    submitRemoval: mocks.submitRemoval,
}));

const ADDRESS: MedusaAddress = {
    address_1: 'Voorbeeldstraat',
    address_2: '1',
    address_name: 'Thuis',
    city: 'Voorbeeldstad',
    company: null,
    first_name: 'Noor',
    id: 'cuaddr_1',
    is_default_shipping: false,
    last_name: 'Verzonnen',
    phone: null,
    postal_code: '1234AB',
};

const client = createQueryClient();
const renew = vi.spyOn(client, 'invalidateQueries');

function show(changes: Partial<MedusaAddress> = {}): void {
    render(
        <WithQuery client={client}>
            <AddressCard
                address={{ ...ADDRESS, ...changes }}
                isOnly={false}
                owner="cus_1"
                titleId="title"
            />
        </WithQuery>,
    );
}

const OTHER = { ...ADDRESS, id: 'cuaddr_2', is_default_shipping: true };

function keepBoth(): void {
    client.setQueryData(queryKeys.addresses('cus_1'), {
        addresses: [ADDRESS, OTHER],
    });
}

const kept = () => client.getQueryData(queryKeys.addresses('cus_1'));

const trash = () => screen.getByRole('button', { name: /^Verwijder adres/ });

beforeEach(() => {
    renew.mockResolvedValue();
    mocks.submitDefault.mockResolvedValue({ received: true });
    mocks.submitRemoval.mockResolvedValue({ received: true });
});

afterEach(() => {
    vi.resetAllMocks();
});

describe('AddressCard', () => {
    it('asks first and goes back to the bin after "Annuleren"', () => {
        show();
        fireEvent.click(trash());

        const keep = screen.getByRole('button', { name: 'Annuleren' });
        expect(
            screen.getByRole('group', { name: 'Adres verwijderen?' }),
        ).toBeTruthy();
        expect(document.activeElement).toBe(keep);

        fireEvent.click(keep);
        expect(document.activeElement).toBe(trash());
        expect(mocks.submitRemoval).not.toHaveBeenCalled();
    });

    it('removes after the question, before the new answer', async () => {
        keepBoth();
        show();
        fireEvent.click(trash());
        fireEvent.click(screen.getByRole('button', { name: 'Verwijderen' }));

        await vi.waitFor(() => {
            expect(mocks.showMessage).toHaveBeenCalledWith({
                kind: 'info',
                text: 'Adres verwijderd.',
            });
        });
        expect(kept()).toEqual({ addresses: [OTHER] });
        expect(mocks.submitRemoval).toHaveBeenCalledExactlyOnceWith({
            id: 'cuaddr_1',
            owner: 'cus_1',
        });
        expect(renew.mock.calls).toEqual([
            [{ queryKey: queryKeys.addresses('cus_1') }],
            [{ queryKey: queryKeys.accountOverviews('cus_1') }],
        ]);
    });

    it('makes the address the only default', async () => {
        keepBoth();
        show();
        fireEvent.click(
            screen.getByRole('button', {
                name: 'Maak Thuis het standaardadres',
            }),
        );

        await vi.waitFor(() => {
            expect(mocks.showMessage).toHaveBeenCalledWith({
                kind: 'success',
                text: 'Standaardadres bijgewerkt.',
            });
        });
        expect(kept()).toEqual({
            addresses: [
                { ...ADDRESS, is_default_shipping: true },
                { ...OTHER, is_default_shipping: false },
            ],
        });
    });

    it('sends a second press only after the first was answered', async () => {
        mocks.submitDefault.mockReturnValue(
            Promise.withResolvers<object>().promise,
        );
        show();
        const button = screen.getByRole('button', {
            name: 'Maak Thuis het standaardadres',
        });
        fireEvent.click(button);
        fireEvent.click(button);
        await answered();
        fireEvent.click(button);
        await answered();
        expect(mocks.submitDefault).toHaveBeenCalledOnce();
    });

    it('removes the next one while the first renewal still runs', async () => {
        renew.mockReturnValue(Promise.withResolvers<undefined>().promise);
        keepBoth();
        render(
            <WithQuery client={client}>
                {[ADDRESS, OTHER].map((address) => (
                    <AddressCard
                        address={address}
                        isOnly={false}
                        key={address.id}
                        owner="cus_1"
                        titleId="title"
                    />
                ))}
            </WithQuery>,
        );
        for (const [place, id] of ['cuaddr_1', 'cuaddr_2'].entries()) {
            const card = within(
                screen.getAllByTestId('card')[place] ?? document.body,
            );
            fireEvent.click(
                card.getByRole('button', { name: /^Verwijder adres/ }),
            );
            fireEvent.click(card.getByRole('button', { name: 'Verwijderen' }));
            await vi.waitFor(() => {
                expect(mocks.showMessage).toHaveBeenCalledTimes(place + 1);
            });
            expect(mocks.submitRemoval).toHaveBeenLastCalledWith({
                id,
                owner: 'cus_1',
            });
        }
        expect(kept()).toEqual({ addresses: [] });
    });

    it('marks the default and takes the name of the person as title', () => {
        show({ address_name: '', is_default_shipping: true });

        expect(screen.getByText('Standaard')).toBeTruthy();
        expect(
            screen.getByRole('heading', { name: 'Noor Verzonnen' }),
        ).toBeTruthy();
        expect(screen.queryByRole('button', { name: /^Maak/ })).toBeNull();
        expect(screen.getByText('1234 AB Voorbeeldstad')).toBeTruthy();
    });
});
