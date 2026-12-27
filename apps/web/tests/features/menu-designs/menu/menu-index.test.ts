import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { Locale } from '@minomarkt/shared/values/locale';
import { describe, expect, it } from 'vitest';

import type { Business } from '~/features/menu-designs/menu/business';
import { indexMenu } from '~/features/menu-designs/menu/menu-index';

import { DUTCH_MENU, menuWordsIn } from '../words-in';
import { sampleItem } from './sample-item';

const BUSINESS: Business = {
    addressLine: '',
    deliveryService: '',
    deliveryUrl: '',
    email: '',
    locality: '',
    logo: null,
    name: SHOP_NAME,
    openingGroups: [],
    phone: '',
    siteHost: '',
    storePhoto: null,
    streetAndCity: '',
};
const PHOTO: Photo = { address: '/pizza.webp', alternativeText: '', id: '1' };

function category(id: string, name: string, itemIds = [id]) {
    return { description: '', id, image: null, itemIds, name };
}

const MENU = indexMenu(
    {
        business: BUSINESS,
        categories: [
            category('special', 'Speciale pizza’s', ['steak', 'tuna']),
            category('classic', 'Klassieke pizza’s', ['tuna', 'margherita']),
            category('kapsalon', 'Kapsalon'),
            category('dishes', 'Schotels'),
            category('drinks', 'Dranken'),
            category('pizza', 'Pizza’s'),
        ],
        items: [
            sampleItem('steak'),
            sampleItem('tuna', { image: PHOTO }),
            sampleItem('margherita'),
            sampleItem('kapsalon'),
            sampleItem('dishes', { image: PHOTO }),
            sampleItem('drinks'),
            sampleItem('pizza'),
        ],
    },
    DUTCH_MENU,
);

describe('the title of categories', () => {
    it.each([
        [[], ''],
        [['kapsalon'], 'Kapsalon'],
        [['kapsalon', 'dishes'], 'Kapsalon & Schotels'],
        [['kapsalon', 'dishes', 'drinks'], 'Kapsalon, Schotels & Dranken'],
        [
            ['kapsalon', 'dishes', 'drinks', 'special', 'pizza'],
            'Kapsalon, Schotels & meer',
        ],
        [['special', 'classic'], 'Pizza’s'],
        [['kapsalon', 'gone'], 'Kapsalon'],
    ])('of %j is "%s"', (categoryIds, title) => {
        expect(MENU.title(categoryIds)).toBe(title);
    });

    it('does not take an adjective at the end for the kind', () => {
        const menu = indexMenu(
            {
                business: BUSINESS,
                categories: [
                    category('pizza', 'Pizze specjalne'),
                    category('wraps', 'Wrapy specjalne'),
                ],
                items: [],
            },
            menuWordsIn(Locale.Polish),
        );
        expect(menu.title(['pizza', 'wraps'])).toBe(
            'Pizze specjalne i Wrapy specjalne',
        );
    });

    it('is what the owner typed, unless that names only one of them', () => {
        const both = ['kapsalon', 'dishes'];
        expect(MENU.titleOr('Van de grill', both)).toBe('Van de grill');
        expect(MENU.titleOr('kapsalon', both)).toBe('Kapsalon & Schotels');
        expect(MENU.titleOr("Pizza's", ['pizza', 'drinks'])).toBe(
            'Pizza’s & Dranken',
        );
        expect(MENU.titleOr('Kapsalon', ['kapsalon'])).toBe('Kapsalon');
        expect(MENU.titleOr('', both)).toBe('Kapsalon & Schotels');
    });
});

describe('the dishes of categories', () => {
    it('come once each, without those that stand elsewhere', () => {
        const ids = (excluded?: ReadonlySet<string>) =>
            MENU.items(['special', 'classic'], excluded).map(({ id }) => id);
        expect(ids()).toEqual(['steak', 'tuna', 'margherita']);
        expect(ids(new Set(['tuna']))).toEqual(['steak', 'margherita']);
    });

    it('give the first photo, or the one of the lowest category', () => {
        const both = ['dishes', 'special'];
        expect(MENU.firstWithImage(both)?.id).toBe('dishes');
        expect(MENU.photoBelow(both)?.id).toBe('tuna');
        expect(MENU.photoBelow(both, new Set(['tuna']))).toBeNull();
    });
});
