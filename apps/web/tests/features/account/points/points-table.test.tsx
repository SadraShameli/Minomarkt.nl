import { PointsKind } from '@minomarkt/shared/values/order';
import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import { PointsTable } from '~/features/account/points/points-table';

const TEXTS = {
    balance: 'Saldo',
    date: 'Datum',
    order: 'Bestelling',
    points: 'Punten',
    value: 'Waarde',
    what: 'Wat',
};

it('shows each entry with its value and the balance below', () => {
    render(
        <PointsTable
            balance="24"
            entries={[
                {
                    at: 'Bijgeschreven na afhalen',
                    id: 'one',
                    kind: null,
                    order: { number: '1042', text: 'Bestelling #1042' },
                    points: '+12',
                    title: 'Onderweg',
                    value: '€0,60',
                },
                {
                    at: '9 januari 2027',
                    id: 'two',
                    kind: PointsKind.Redeemed,
                    order: null,
                    points: '–50',
                    title: 'Ingewisseld',
                    value: '–€2,50',
                },
            ]}
            texts={TEXTS}
            worth="€1,20"
        />,
    );
    const pending = screen.getByRole('row', { name: /Onderweg/ });
    expect(within(pending).getByText('Bijgeschreven na afhalen')).toBeDefined();
    expect(within(pending).getByText('+12')).toBeDefined();
    expect(within(pending).getByRole('link').getAttribute('href')).toBe(
        '/account/bestelgegevens/1042/',
    );
    const redeemed = screen.getByRole('row', { name: /Ingewisseld/ });
    expect(within(redeemed).getByText('9 januari 2027')).toBeDefined();
    expect(within(redeemed).getByText('–50')).toBeDefined();
    expect(within(redeemed).getByText('–€2,50')).toBeDefined();
    const total = screen.getByRole('row', { name: /Saldo/ });
    expect(within(total).getByText('24')).toBeDefined();
});
