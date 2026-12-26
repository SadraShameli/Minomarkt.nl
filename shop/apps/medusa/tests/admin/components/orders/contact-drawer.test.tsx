import { OrderState } from '@minomarkt/shared/values/order';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ContactDrawer } from '../../../../src/admin/components/orders/contact-drawer.tsx';
import { assembleOrder } from '../../../../src/workflows/staff-orders/read/read-order.ts';
import { inventFacts } from '../../../workflows/staff-orders/invent-facts.ts';
import { showInDashboard } from './pretend-dashboard.tsx';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

const ask = vi.fn();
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
        const [address, { body }] = ask.mock.calls[0] ?? [];
        expect(address).toBe('/admin/shop/orders/order_1/change');
        expect(JSON.parse(body)).toEqual({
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
