import {
    callOf,
    type PretendFetch,
    readBody,
} from '@minomarkt/medusa/tests/admin/pretend-shop';
import { inventFacts } from '@minomarkt/medusa/tests/workflows/staff-orders/invent-facts';
import { OrderState } from '@minomarkt/shared/values/order';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ContactDrawer } from '~/admin/components/orders/contact-drawer';
import { assembleOrder } from '~/workflows/staff-orders/read/read-order';

import { showInDashboard } from './pretend-dashboard.tsx';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

const ask = vi.fn<PretendFetch>();
const onClose = vi.fn();

function show(): void {
    showInDashboard(
        <ContactDrawer
            onClose={onClose}
            order={{
                contact: {
                    email: 'anna@example.test',
                    firstName: 'Anna',
                    lastName: 'Voorbeeld',
                    phone: '+31612345678',
                },
                id: 'order_1',
                number: '1042',
                state: OrderState.Received,
            }}
        />,
    );
}

function fill(label: string, value: string): void {
    const field = screen.getByLabelText(label);
    fireEvent.change(field, { target: { value } });
    fireEvent.blur(field);
}

const save = () => screen.getByRole('button', { name: 'contact.save' });

beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', ask);
    ask.mockResolvedValue(Response.json(assembleOrder(inventFacts())));
});

describe('the window for contact details', () => {
    it.each([
        ['contact.phone', '12'],
        ['contact.email', 'geen adres'],
        ['contact.firstName', ' '],
    ])('refuses a wrong %s', (label, value) => {
        show();
        fill(label, value);
        expect(screen.getByRole('alert').textContent).toBe('contact.wrong');
        expect(save().hasAttribute('disabled')).toBe(true);
    });

    it('may leave the email empty', async () => {
        show();
        fill('contact.email', '');
        fireEvent.click(save());
        await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
        const [address, request] = callOf(ask, 0);
        expect(address).toBe('/admin/shop/orders/order_1/change');
        expect(readBody(request)).toEqual({
            contact: {
                email: null,
                firstName: 'Anna',
                lastName: 'Voorbeeld',
                phone: '+31612345678',
            },
            seenState: 'received',
            work: 'contact',
        });
    });
});
