import { PointsKind } from '@minomarkt/shared/values/order';
import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import { PointsTable } from '~/features/account/points/points-table';

const AT = '2027-01-09T12:00:00.000Z';

it('shows each entry with its value and the balance below', () => {
    render(
        <PointsTable
            balance={24}
            entries={[
                {
                    at: AT,
                    balance: null,
                    id: 'one',
                    kind: PointsKind.Earned,
                    orderNumber: '1042',
                    pending: true,
                    points: 12,
                    valueCents: 60,
                },
                {
                    at: AT,
                    balance: 24,
                    id: 'two',
                    kind: PointsKind.Redeemed,
                    orderNumber: null,
                    pending: false,
                    points: -50,
                    valueCents: -250,
                },
            ]}
            hasValue
            worthCents={120}
        />,
    );
    const pending = screen.getByRole('row', { name: /Onderweg/ });
    expect(within(pending).getByText('Bijgeschreven na afhalen')).toBeDefined();
    expect(within(pending).getByText('+12')).toBeDefined();
    expect(
        within(pending).getByRole('link').getAttribute('href'),
    ).toBe('/account/bestelgegevens/1042/');
    const redeemed = screen.getByRole('row', { name: /Ingewisseld/ });
    expect(within(redeemed).getByText('9 januari 2027')).toBeDefined();
    expect(within(redeemed).getByText('–50')).toBeDefined();
    expect(within(redeemed).getByText('–€\u00A02,50')).toBeDefined();
    const total = screen.getByRole('row', { name: /Saldo/ });
    expect(within(total).getByText('24')).toBeDefined();
});
