import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import { inventShort } from '@minomarkt/medusa/tests/telegram/invent-short';
import { screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { OrderCard } from '~/admin/components/orders/order-card';

it('keeps a name and a note in their own direction', () => {
    const order = inventShort(1042, undefined, {
        customerNote: 'بدون بصل.',
        name: 'نور مثال',
    });
    showInDashboard(<OrderCard actions={null} order={order} />);
    expect(screen.getByText('نور مثال').tagName).toBe('BDI');
    expect(screen.getByText('بدون بصل.').getAttribute('dir')).toBe('auto');
});
