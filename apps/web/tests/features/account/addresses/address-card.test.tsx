import type { MedusaAddress } from '@minomarkt/shared/shapes/addresses';
import { fireEvent, render, screen } from '@testing-library/react';
import type { MouseEvent, PropsWithChildren, Ref } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AddressCard } from '~/features/account/addresses/address-card';

const mocks = vi.hoisted(() => ({
    refresh: vi.fn(),
    replace: vi.fn(),
    showMessage: vi.fn(),
    submitDefault: vi.fn(),
    submitRemoval: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ refresh: mocks.refresh, replace: mocks.replace }),
}));
vi.mock('next/link', () => ({
    default: ({
        children,
        href,
        onNavigate,
        ref,
        'aria-label': label,
    }: PropsWithChildren<{
        'aria-label'?: string;
        href: string;
        onNavigate?: (event: MouseEvent) => void;
        ref?: Ref<HTMLAnchorElement>;
    }>) => (
        <a aria-label={label} href={href} onClick={onNavigate} ref={ref}>
            {children}
        </a>
    ),
}));
vi.mock('~/components/messages', () => ({
    MessageType: { Error: 'error', Info: 'info', Success: 'success' },
    showMessage: mocks.showMessage,
}));
vi.mock('~/components/motion/enter', () => ({
    Enter: ({ children }: PropsWithChildren) => <div>{children}</div>,
}));
vi.mock('~/features/account/addresses/actions', () => ({
    makeDefaultWithoutScripts: vi.fn(),
    removeWithoutScripts: vi.fn(),
    submitDefault: mocks.submitDefault,
    submitRemoval: mocks.submitRemoval,
}));

const ADDRESS: MedusaAddress = {
    address_1: 'Voorbeeldstraat',
    address_2: '1',
    address_name: 'Thuis',
    city: 'Voorbeeldstad',
    company: null,
    country_code: 'nl',
    first_name: 'Noor',
    id: 'cuaddr_1',
    is_default_shipping: false,
    last_name: 'Verzonnen',
    phone: null,
    postal_code: '1234AB',
};

function show(changes: Partial<MedusaAddress> = {}): void {
    render(
        <AddressCard
            address={{ ...ADDRESS, ...changes }}
            isAskedToRemove={false}
            isOnly={false}
            owner="cus_1"
            titleId="title"
        />,
    );
}

const trash = () => screen.getByRole('link', { name: /^Verwijder adres/ });

beforeEach(() => {
    mocks.submitDefault.mockResolvedValue({ result: 'done' });
    mocks.submitRemoval.mockResolvedValue({ result: 'done' });
});

afterEach(() => {
    vi.resetAllMocks();
});

describe('AddressCard', () => {
    it('asks first and goes back to the bin after "Annuleren"', () => {
        show();
        fireEvent.click(trash());

        const keep = screen.getByRole('link', { name: 'Annuleren' });
        expect(
            screen.getByRole('group', { name: 'Adres verwijderen?' }),
        ).toBeTruthy();
        expect(document.activeElement).toBe(keep);

        fireEvent.click(keep);
        expect(document.activeElement).toBe(trash());
        expect(mocks.submitRemoval).not.toHaveBeenCalled();
    });

    it('removes after the question', async () => {
        show();
        fireEvent.click(trash());
        fireEvent.click(screen.getByRole('button', { name: 'Verwijderen' }));

        await vi.waitFor(() => {
            expect(mocks.showMessage).toHaveBeenCalledWith({
                kind: 'info',
                text: 'Adres verwijderd.',
            });
        });
        expect(mocks.submitRemoval).toHaveBeenCalledExactlyOnceWith({
            id: 'cuaddr_1',
            owner: 'cus_1',
        });
        expect(mocks.refresh).toHaveBeenCalled();
    });

    it('makes the address the default', async () => {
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
    });

    it('marks the default and takes the name of the person as title', () => {
        show({ address_name: '', is_default_shipping: true });

        expect(screen.getByText('Standaard')).toBeTruthy();
        expect(
            screen.getByRole('heading', { name: 'Noor Verzonnen' }),
        ).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
        expect(screen.getByText('1234 AB Voorbeeldstad')).toBeTruthy();
    });
});
