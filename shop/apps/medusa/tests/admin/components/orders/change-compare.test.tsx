import type { Amounts } from '@minomarkt/shared/shapes/amounts';
import type { ChangePreview } from '@minomarkt/shared/shapes/refund';
import { OrderState } from '@minomarkt/shared/values/order';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ChangeCompare } from '../../../../src/admin/components/orders/change-compare.tsx';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

function amounts(netCents: number): Amounts {
    return {
        coupons: [],
        depositCents: 0,
        goodsCents: netCents,
        lines: [],
        packages: [],
        pointsEarned: 0,
        pointsSpent: 0,
        rates: [],
        total: {
            baseCents: netCents,
            couponCents: 0,
            grossCents: netCents,
            netCents,
            packageCents: 0,
            pointsCents: 0,
            vatCents: 0,
        },
    };
}

const line = {
    change: 'same',
    lineId: 'line_soup',
    name: 'Soep',
    newCents: 1100,
    newChoices: [],
    newPieces: 2,
    oldCents: 1100,
    oldChoices: [],
    oldPieces: 2,
} as const satisfies ChangePreview['lines'][number];

const preview: ChangePreview = {
    differenceCents: -400,
    key: 'invented-key',
    lines: [
        line,
        {
            ...line,
            change: 'removed',
            lineId: 'line_bread',
            name: 'Brood',
            newPieces: 0,
        },
        { ...line, change: 'added', lineId: null, name: 'Salade' },
    ],
    lostPackages: [{ name: 'Gezinsbox', savingCents: 400 }],
    new: amounts(2100),
    old: amounts(2500),
    orderId: 'order_1',
    paidCents: 2500,
    refunds: [{ amountCents: 400, way: 'online' }],
    way: 'cash',
};

const plain = (text: string | null) => (text ?? '').replaceAll('\u00A0', ' ');

describe('the old and the new order', () => {
    it('names what each line does', () => {
        render(
            <ChangeCompare preview={preview} state={OrderState.Received} />,
        );
        for (const change of ['same', 'removed', 'added']) {
            expect(screen.getByText(`entry.change.${change}`)).toBeTruthy();
        }
    });

    it('has one line about money, and tells of a broken package', () => {
        const { container } = render(
            <ChangeCompare preview={preview} state={OrderState.Received} />,
        );
        const text = plain(container.textContent);
        expect(text).toContain('De klant krijgt terug: € 4,00 via Mollie.');
        expect(text).toContain(
            'Gezinsbox is niet meer compleet. De pakketkorting van € 4,00 vervalt.',
        );
        expect(text).toContain('€ 25,00');
        expect(text).toContain('€ 21,00');
    });
});
