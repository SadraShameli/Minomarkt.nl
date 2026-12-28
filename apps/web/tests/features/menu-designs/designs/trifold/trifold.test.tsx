import { DUTCH_MENU } from '@minomarkt/web/tests/features/menu-designs/words-in';
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { trifoldSettings } from '~/content/designs/trifold';
import { readDesignValues } from '~/features/menu-designs/design-fields';
import type { DesignScreen } from '~/features/menu-designs/designs/design';
import { trifold } from '~/features/menu-designs/designs/trifold';
import type { MenuIndex } from '~/features/menu-designs/menu/menu-index';

import { dishes, menuOf } from './sample-trifold';

const LONG = { description: 'Voorbeeld' };

function screensOf(
    menu: MenuIndex,
    stored: Readonly<Record<string, unknown>> = {},
): readonly DesignScreen[] {
    const values = readDesignValues(trifoldSettings, stored, {
        categoryIds: new Set(menu.categories.map(({ id }) => id)),
        dishIds: new Set(menu.categories.flatMap(({ itemIds }) => itemIds)),
    });
    return trifold.screens?.({ menu, t: DUTCH_MENU.sheets, values }) ?? [];
}

function showSide(place: number, screens: readonly DesignScreen[]): void {
    render(screens[place]?.content);
}

describe('trifold', () => {
    it('has an outside and an inside, also without dishes', () => {
        expect(
            screensOf(menuOf({})).map(({ key, title }) => [key, title]),
        ).toEqual([
            ['buitenkant', 'Buitenkant'],
            ['binnenkant', 'Binnenkant'],
        ]);
    });

    it('never has a third side, however long the menu is', () => {
        const names = ['a', 'b', 'c', 'd', 'e'];
        const menu = menuOf(
            Object.fromEntries(
                names.map((name) => [name, dishes(name, 25, LONG)]),
            ),
        );

        const screens = screensOf(menu);
        expect(screens.map(({ key }) => key)).toEqual([
            'buitenkant',
            'binnenkant',
        ]);
        showSide(1, screens);
        expect(screen.getAllByText('e-25')).toHaveLength(1);
    });

    it('shows how to order, with the code of the delivery service', () => {
        showSide(0, screensOf(menuOf({ drinks: dishes('drinks', 8) })));

        expect(screen.getByText('Zo bestel je.')).toBeTruthy();
        expect(
            screen.getByText('Voorbeeldwijk · ruim gratis parkeren'),
        ).toBeTruthy();
        expect(
            screen.getByRole('img', { name: 'https://delivery.example.test/' }),
        ).toBeTruthy();
        expect(screen.getByRole('heading', { name: 'drinks' })).toBeTruthy();
    });

    it('leaves the card out without a delivery service', () => {
        showSide(0, screensOf(menuOf({}, { deliveryUrl: '' })));

        expect(screen.queryByText('QR · Thuisbezorgd')).toBeNull();
    });

    it('shows each boxed dish once, also in a column of its own', () => {
        const menu = menuOf({
            box: dishes('box', 2, LONG),
            grill: dishes('grill', 2, LONG),
        });
        showSide(
            1,
            screensOf(menu, {
                trifold_middle_categories: ['grill'],
                trifold_middle_panel_products: ['grill-1'],
                trifold_right_box_products: ['box-1', 'box-2'],
                trifold_right_categories: ['box'],
            }),
        );

        for (const name of ['box-1', 'box-2', 'grill-1', 'grill-2']) {
            expect(screen.getAllByText(name)).toHaveLength(1);
        }
        const panel = screen
            .getByRole('heading', { name: 'Spareribs' })
            .closest<HTMLElement>('[data-kit-panel]');
        expect(panel && within(panel).getByText('grill-1')).toBeTruthy();
    });
});
