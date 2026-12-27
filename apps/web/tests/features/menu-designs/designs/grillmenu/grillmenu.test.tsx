import type { HoursForSite } from '@minomarkt/shared/shapes/site-settings';
import { sampleItem } from '@minomarkt/web/tests/features/menu-designs/menu/sample-item';
import { DUTCH_MENU } from '@minomarkt/web/tests/features/menu-designs/words-in';
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { grillmenuSettings } from '~/content/designs/grillmenu';
import { readDesignValues } from '~/features/menu-designs/design-fields';
import { grillMenu } from '~/features/menu-designs/designs/grillmenu';
import { openingRows } from '~/features/menu-designs/menu/business';
import { indexMenu } from '~/features/menu-designs/menu/menu-index';
import type { MenuItem } from '~/features/menu-designs/menu/menu-item';

vi.mock('next/image', () => ({
    default: ({ alt }: { alt: string }) => <span aria-label={alt} role="img" />,
}));
vi.mock('~/features/menu-designs/kit/fit/use-fit-scale', () => ({
    useFitScale: vi.fn(),
}));

const PHOTO = { address: '/pizza.webp', alternativeText: '', id: '1' };

const HOURS: HoursForSite['groups'][number]['days'] = [
    { closed: false, closes: '20:00', day: 'monday', opens: '12:00' },
];

function dish(id: string, hasPhoto = false): MenuItem {
    return sampleItem(id, { image: hasPhoto ? PHOTO : null });
}

const ITEMS = [
    dish('Steak'),
    dish('Tonno'),
    dish('Margherita', true),
    dish('Kapsalon', true),
    dish('Schotel', true),
    dish('Wrap'),
    dish('Cola'),
];

const NAMES = {
    grill: ['Kapsalon'],
    pizza: ['Margherita'],
    schotels: ['Schotel'],
    special: ['Steak', 'Tonno'],
    drinks: ['Cola'],
    wraps: ['Wrap'],
};

const MENU = indexMenu(
    {
        business: {
            addressLine: 'Voorbeeldstraat 1, 1234 AB Voorbeeldstad',
            deliveryService: 'Thuisbezorgd',
            deliveryUrl: '',
            email: '',
            locality: 'Voorbeeldstad',
            logo: null,
            name: 'Voorbeeld',
            openingGroups: [
                {
                    isPickup: true,
                    name: 'Afhalen',
                    rows: openingRows(HOURS, DUTCH_MENU),
                },
            ],
            phone: '020 000 0000',
            siteHost: 'example.test',
            storePhoto: null,
            streetAndCity: '',
        },
        categories: Object.entries(NAMES).map(([id, itemIds]) => ({
            description: '',
            id,
            image: null,
            itemIds,
            name: `Soort ${id}`,
        })),
        items: ITEMS,
    },
    DUTCH_MENU,
);

function show(place: number, stored: Record<string, unknown> = {}) {
    const values = readDesignValues(
        grillmenuSettings,
        {
            grillmenu_back_left_categories: ['grill'],
            grillmenu_back_middle_categories: ['wraps'],
            grillmenu_back_right_categories: ['schotels'],
            grillmenu_front_categories: ['special', 'pizza'],
            ...stored,
        },
        {
            categoryIds: new Set(Object.keys(NAMES)),
            dishIds: new Set(ITEMS.map(({ id }) => id)),
        },
    );
    const screens =
        grillMenu.screens?.({ menu: MENU, t: DUTCH_MENU.sheets, values }) ?? [];
    return { ...render(screens[place]?.content), screens };
}

afterEach(cleanup);

describe('the grill menu', () => {
    it('has two sides, with a place on the back for what has none', () => {
        const { screens } = show(1);
        expect(screens.map(({ key }) => key)).toEqual([
            'voorkant',
            'achterkant',
        ]);
        expect(screen.getByText('Cola')).toBeDefined();
        expect(screen.getByText('Wrap')).toBeDefined();
    });

    it('names its categories, or shows the title of the owner', () => {
        show(0);
        expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
            MENU.title(['special', 'pizza']),
        );
        cleanup();
        show(0, { grillmenu_front_title: 'Van de grill' });
        expect(screen.getByText('Van de grill')).toBeDefined();
    });

    it('has the photo of the front only when one is chosen', () => {
        show(0);
        expect(screen.queryByRole('img', { name: 'Margherita' })).toBeNull();
        cleanup();
        show(0, { grillmenu_front_photo: ['Margherita'] });
        expect(screen.getByRole('img', { name: 'Margherita' })).toBeDefined();
    });

    it('fills each column of the back with a photo of its own', () => {
        show(1);
        const photos = screen
            .getAllByRole('img')
            .map((photo) => photo.getAttribute('aria-label'));
        expect(photos).toContain('Kapsalon');
        expect(photos).toContain('Schotel');
    });

    it('shows the chosen dish once, with its price', () => {
        const { container } = show(1, { grillmenu_back_photo: ['Kapsalon'] });
        expect(screen.getAllByRole('img', { name: 'Kapsalon' })).toHaveLength(
            1,
        );
        expect(screen.queryByRole('img', { name: 'Schotel' })).toBeNull();
        const feature = container.querySelector<HTMLElement>('figure');
        expect(feature).not.toBeNull();
        if (feature) {
            expect(within(feature).getByText('€10,00')).toBeDefined();
        }
    });

    it.each([0, 1])('keeps the foot of side %i light', (place) => {
        const { container } = show(place);
        expect(container.querySelector('footer')?.dataset.screenTheme).toBe(
            'light',
        );
    });
});
