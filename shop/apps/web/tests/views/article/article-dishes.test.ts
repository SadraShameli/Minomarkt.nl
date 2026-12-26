import type { Category, Dish } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

import type { RedirectView } from '~/server/content';
import { articleDishes } from '~/views/article/article-dishes';

function dish(id: string, changes: Partial<Dish> = {}): Dish {
    return {
        address: id,
        availability: DishAvailability.Available,
        hiddenFromList: false,
        id,
        ...changes,
    } as Dish;
}

function category(id: string, ...bestSoldDishIds: string[]): Category {
    return { address: id, bestSoldDishIds, id } as Category;
}

const menu = {
    categories: [
        category('pizza', 'p1', 'p2', 'p3', 'p4'),
        category('kapsalon', 'k1', 'k2'),
    ],
    dishes: [
        ...['p1', 'p2', 'p3', 'p4', 'k1', 'k2', 'cola'].map((id) => dish(id)),
        dish('op', { availability: DishAvailability.SoldOut }),
        dish('verborgen', { hiddenFromList: true }),
    ],
};

function linksTo(...urls: string[]) {
    return {
        root: {
            children: urls.map((url) => ({
                children: [{ text: 'hier', type: 'text' }],
                fields: { linkType: 'custom', url },
                type: 'link',
            })),
            type: 'root',
        },
    };
}

function shown(urls: string[], redirects: RedirectView[] = []): string[] {
    return articleDishes(linksTo(...urls), menu, redirects).map(({ id }) => id);
}

function redirect(from: string, kind: 'category' | 'dish', id: string) {
    return {
        from,
        goal: { id, kind, type: 'shop' },
        madeBy: 'itself',
    } as RedirectView;
}

describe('the dishes below an article', () => {
    it('are the linked ones, in the order of the text', () => {
        expect(shown(['/product/k1/', '/menu/', '/product/cola/'])).toEqual([
            'k1',
            'cola',
        ]);
        expect(
            shown(['https://shop.example.test/product/p1/?utm_source=x']),
        ).toEqual(['p1']);
    });

    it('come from each linked category in turn', () => {
        expect(
            shown(['/product-category/pizza/', '/product-category/kapsalon/']),
        ).toEqual(['p1', 'k1', 'p2', 'k2']);
    });

    it('are linked dishes first, each once, and at most four', () => {
        expect(
            shown([
                '/product-category/eten/pizza/',
                '/product/p1/',
                '/product/p1/',
            ]),
        ).toEqual(['p1', 'p2', 'p3', 'p4']);
        expect(
            shown(['p1', 'p2', 'p3', 'p4', 'k1'].map((id) => `/product/${id}/`)),
        ).toHaveLength(4);
    });

    it('leave out what is sold out, hidden or gone', () => {
        expect(
            shown(
                ['op', 'verborgen', 'weg', 'cola'].map(
                    (id) => `/product/${id}/`,
                ),
            ),
        ).toEqual(['cola']);
    });

    it('know the former address of a category and a dish', () => {
        expect(
            shown(
                ['/product-category/oud/', '/product/oude-cola/'],
                [
                    redirect('/product-category/oud/', 'category', 'kapsalon'),
                    redirect('/product/oude-cola/', 'dish', 'cola'),
                ],
            ),
        ).toEqual(['cola', 'k1', 'k2']);
    });

    it('are not there without links or text', () => {
        expect(shown(['/contact/'])).toEqual([]);
        expect(articleDishes(null, menu, [])).toEqual([]);
    });
});
