import { DishUnit } from '@minomarkt/shared/values/catalogue';
import { Locale } from '@minomarkt/shared/values/locale';
import { OrderState } from '@minomarkt/shared/values/order';
import { render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { OrderAmounts } from '~/features/order/order-amounts';
import { orderEntries, orderSums } from '~/features/order/order-contents';
import { OrderLines } from '~/features/order/order-lines';
import { orderState } from '~/features/order/order-state';
import { OrderSteps } from '~/features/order/order-steps';
import { STEP_PICTURES } from '~/features/order/server-pictures';

import { mixedOrder } from './mixed-order';
import { orderWordsIn } from './order-words-in';

vi.mock('~/server/shop', () => ({}));
vi.mock('~/components/map/shop-map', () => ({ ShopMap: () => null }));
vi.mock('~/components/drawings/moving-drawing', () => ({
    MovingDrawing: ({ children }: PropsWithChildren) => children,
}));

function stepsOf(state: OrderState) {
    return orderState(
        { ...mixedOrder(), state },
        {
            ...orderWordsIn(Locale.Dutch),
            isSignedIn: false,
            phone: '',
            pointsAreOn: false,
            ways: { confirmsByMail: true, confirmsBySms: false },
        },
    ).steps;
}

describe('the lines', () => {
    it('shows a package with its saving and its dishes', () => {
        render(<OrderLines entries={orderEntries(mixedOrder())} />);
        expect(
            screen
                .getAllByRole('heading')
                .map(({ textContent }) => textContent),
        ).toEqual(['2× Grillpakket', '2× Grillschotel', '2× Cola', '2× Soep']);
        expect(screen.getByText('Je bespaart €3,24')).toBeDefined();
        expect(screen.getByText('€14,53 per stuk')).toBeDefined();
        expect(screen.getByText('€5,50 per stuk')).toBeDefined();
    });

    it('links a dish, and not one that is gone', () => {
        const view = mixedOrder();
        const lines = view.lines.map((line) =>
            line.id === 'soup' ? { ...line, address: null } : line,
        );
        render(<OrderLines entries={orderEntries({ ...view, lines })} />);
        expect(
            screen
                .getAllByRole('link')
                .map((link) => link.getAttribute('href')),
        ).toEqual(['/gerecht/grill/', '/gerecht/cola/']);
    });

    it('shows the choices with the price of that time', () => {
        const view = mixedOrder();
        const choice = { choiceId: null, groupId: null, groupTitle: 'Saus' };
        const lines = view.lines
            .filter(({ id }) => id === 'soup')
            .map((line) => ({
                ...line,
                choices: [
                    { ...choice, label: 'Sambal', priceCents: 50 },
                    {
                        ...choice,
                        groupTitle: 'Ui',
                        label: 'Geen',
                        priceCents: 0,
                    },
                ],
                name: 'Gehakt',
                unit: DishUnit.Kilo,
            }));
        render(<OrderLines entries={orderEntries({ ...view, lines })} />);
        const [, first, second] = screen.getAllByRole('listitem');
        expect(first?.textContent).toBe('Sambal +€0,50,');
        expect(second?.textContent).toBe('Ui: geen');
        expect(screen.getByText('€5,50 per kilo')).toBeDefined();
    });
});

describe('the amounts', () => {
    it('stand in the order of today', () => {
        const { container } = render(<OrderAmounts sums={orderSums(mixedOrder())} />);
        const labels = [...container.querySelectorAll('dt')].map(
            ({ textContent }) => textContent,
        );
        expect(labels).toEqual([
            'Subtotaal',
            'Statiegeld',
            'Kortingscode TEST',
            'Mino Punten',
            'Totaal',
            'waarvan 9% btw',
            'waarvan 21% btw',
            'Terugbetaald',
            'Totaal na terugbetaling',
        ]);
        const amounts = [...container.querySelectorAll('dd')].map(
            ({ textContent }) => textContent.replaceAll('\u00A0', ' '),
        );
        expect(amounts.slice(0, 5)).toEqual([
            '€40,06',
            '€0,30',
            '-€5,00',
            '-€5,00',
            '€30,36',
        ]);
        expect(amounts.slice(-2)).toEqual(['€7,50', '€22,86']);
    });

    it('say what the shop still has to pay back', () => {
        const view = { ...mixedOrder(), openCents: -550, owedCents: 550 };
        const { container } = render(<OrderAmounts sums={orderSums(view)} />);
        const last = (name: string) =>
            [...container.querySelectorAll(name)].at(-1)?.textContent;
        expect(last('dt')).toBe('Je krijgt nog terug');
        expect(last('dd')?.replaceAll('\u00A0', ' ')).toBe('€5,50');
    });
});

describe('the steps', () => {
    it('marks the step of now and gives the moment of ordering', () => {
        render(<OrderSteps pictures={STEP_PICTURES} steps={stepsOf(OrderState.Preparing)} />);
        const steps = screen.getAllByRole('listitem');
        expect(steps.map((step) => step.getAttribute('aria-current'))).toEqual([
            null,
            'step',
            null,
            null,
        ]);
        expect(steps[0]?.textContent).toBe('Ontvangen9 januari · 17:30Klaar');
        expect(steps[1]?.textContent).toBe('In voorbereiding');
    });

    it('is finished when it is picked up', () => {
        render(<OrderSteps pictures={STEP_PICTURES} steps={stepsOf(OrderState.PickedUp)} />);
        expect(screen.getAllByText('Klaar')).toHaveLength(4);
    });

    it('shows nothing without steps', () => {
        const { container } = render(<OrderSteps pictures={STEP_PICTURES} steps={[]} />);
        expect(container.childElementCount).toBe(0);
    });
});
