import type { DishCardNow } from '@minomarkt/shared/shapes/catalogue';
import { expect, it } from 'vitest';

import type { CardDish } from '~/features/menu/card/card-data';
import { cardDishWithNow } from '~/features/menu/card/card-dish-now';

const DISH: CardDish = {
    address: 'pizza',
    allergens: null,
    extras: [],
    id: 'pizza',
    isInStock: true,
    isOrderable: true,
    labels: [],
    name: 'Pizza',
    priceCents: 1000,
    sizes: [
        { choiceId: 'a', label: 'Klein', priceCents: 1000 },
        { choiceId: 'b', label: 'Groot', priceCents: 1300 },
    ],
    text: '',
    wasCents: null,
};
const NOW: DishCardNow = {
    availability: 'available',
    id: 'pizza',
    offer: null,
    preorder: null,
    priceCents: 1000,
    priceFrom: false,
    requiredCents: 0,
    stock: null,
};

it('leaves the same dish alone', () => {
    expect(cardDishWithNow(DISH, undefined)).toBe(DISH);
    expect(cardDishWithNow(DISH, NOW)).toBe(DISH);
});

it('moves every size along with the price of now', () => {
    const now = cardDishWithNow(DISH, { ...NOW, priceCents: 900 });
    expect(now.priceCents).toBe(900);
    expect(now.sizes.map(({ priceCents }) => priceCents)).toEqual([900, 1200]);
});

it('cannot be ordered when it is sold out or gone', () => {
    expect(
        cardDishWithNow(DISH, { ...NOW, availability: 'sold_out' }),
    ).toMatchObject({ isInStock: false, isOrderable: false });
    expect(cardDishWithNow(DISH, null)).toMatchObject({
        isInStock: false,
        isOrderable: false,
    });
});
