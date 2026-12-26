import type { DishCard } from '@minomarkt/shared/shapes/catalogue';
import {
    DishAvailability,
    DishLabel,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    PreorderBadge,
    SoldOutBadge,
} from '~/features/menu/availability-badge';
import { LabelPlace, PhotoLabels } from '~/features/menu/dish-labels';
import { DishAllergens, DishNotices } from '~/features/menu/dish-notices';

const { conflictsOf } = vi.hoisted(() => ({
    conflictsOf: vi.fn((): string[] => []),
}));

vi.mock('~/features/menu/visitor', () => ({
    useVisitor: () => ({ conflictsOf }),
}));

type NoticedDish = Pick<
    DishCard,
    'allergensChecked' | 'availability' | 'preorder' | 'terms'
>;

const DISH: NoticedDish = {
    allergensChecked: true,
    availability: DishAvailability.Available,
    preorder: null,
    terms: [],
};

const PREORDER = { day: '2027-01-09', orderUntil: '2027-01-08T17:00:00Z' };

const milk = {
    address: 'melk',
    drawing: null,
    id: 'milk',
    kind: TermKind.Allergen,
    name: 'Melk',
    position: 1,
    text: '',
};

function noticesOf(dish: Partial<NoticedDish>): string[] {
    render(<DishNotices dish={{ ...DISH, ...dish }} />);
    return screen
        .queryAllByRole('status')
        .map(({ textContent }) => textContent ?? '');
}

beforeEach(() => {
    conflictsOf.mockReturnValue([]);
});

describe('DishNotices', () => {
    it('says nothing about a normal dish', () => {
        expect(noticesOf({})).toEqual([]);
    });

    it('names the allergens to avoid', () => {
        conflictsOf.mockReturnValue(['Gluten', 'Melk']);

        expect(noticesOf({})).toEqual([
            'Bevat gluten en melkJe wilt dit vermijden',
        ]);
    });

    it.each([
        [
            DishAvailability.PreorderOpen,
            'Voorbestelling voor zaterdag 9 januariBestel tot vrijdag 8 januari 18:00',
        ],
        [
            DishAvailability.PreorderFull,
            'Volgeboekt voor zaterdag 9 januari',
        ],
        [DishAvailability.PreorderClosed, 'Voorbestellen is gesloten'],
    ])('explains the preorder state %s', (availability, text) => {
        expect(noticesOf({ availability, preorder: PREORDER })).toEqual([
            text,
        ]);
    });

    it('says when a dish is off or not checked', () => {
        expect(
            noticesOf({
                allergensChecked: false,
                availability: DishAvailability.SoldOut,
            }),
        ).toEqual([
            'Niet op voorraad',
            'De allergenen van dit gerecht zijn nog niet gecontroleerd.Vraag het ons voor je bestelt.',
        ]);
    });
});

describe('DishAllergens', () => {
    it.each([
        [{ terms: [milk] }, 'Allergenen: Melk'],
        [{}, 'Allergenen: geen van de 14 wettelijke allergenen.'],
        [{ allergensChecked: false }, ''],
    ])('never looks empty after a check: %o', (dish, text) => {
        const { container } = render(
            <DishAllergens dish={{ ...DISH, ...dish }} />,
        );

        expect(container.textContent).toBe(text);
    });
});

describe('labels of a card', () => {
    it('reads the allergy out in full and keeps every label as text', () => {
        render(
            <PhotoLabels
                hasConflict
                labels={[DishLabel.Vegetarian, DishLabel.Spicy]}
                place={LabelPlace.Row}
            />,
        );

        expect(screen.getAllByRole('listitem')).toHaveLength(3);
        expect(screen.getByText('Bevat je allergenen')).toBeTruthy();
        expect(screen.getByText('Vegetarisch')).toBeTruthy();
        expect(screen.getByText('Pittig')).toBeTruthy();
    });

    it('says "Uitverkocht" only for a dish without a preorder', () => {
        const { container } = render(
            <>
                <SoldOutBadge
                    dish={{ ...DISH, availability: DishAvailability.SoldOut }}
                />
                <PreorderBadge
                    dish={{ ...DISH, availability: DishAvailability.SoldOut }}
                />
            </>,
        );

        expect(container.textContent).toBe('Uitverkocht');
    });
});
