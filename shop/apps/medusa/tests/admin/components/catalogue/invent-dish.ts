import type { AdminProduct } from '@medusajs/framework/types';

import type { OfferForOwner } from '../../../../src/workflows/catalogue/offer-shapes.ts';
import { PRODUCT_STATUS } from '../../../../src/workflows/catalogue/product-status.ts';
import type { DishForStaff } from '../../../../src/workflows/catalogue/read/read-dishes.ts';

export const DISH_ID = 'prod_1';

export const PRODUCT = {
    handle: 'verzonnen-soep',
    id: DISH_ID,
    type: null,
} as AdminProduct;

interface DishChanges {
    readonly details?: Partial<NonNullable<DishForStaff['dish']['details']>>;
    readonly dish?: Partial<Omit<DishForStaff['dish'], 'details'>>;
    readonly stock?: Partial<DishForStaff['stock']>;
}

export function inventDish({
    details,
    dish,
    stock,
}: DishChanges = {}): DishForStaff {
    return {
        checkedBy: null,
        choices: { groups: [], state: 'state_1' },
        dish: {
            allow_backorder: false,
            category_ids: [],
            choice_groups: [],
            choices: [],
            description: null,
            details: {
                allergens_checked_at: null,
                allergens_checked_by: null,
                deposit_cents: 0,
                extras: [],
                hidden: false,
                low_stock_at: null,
                mail_note: null,
                one_per_order: false,
                order_until: null,
                packaged: null,
                position: 3,
                preorder_day: null,
                publish_at: null,
                related_button: null,
                related_text: null,
                related_title: null,
                search_description: null,
                search_title: null,
                square_photo: null,
                subtitle: null,
                unit: 'piece',
                usage_text: null,
                ...details,
            },
            handle: 'verzonnen-soep',
            photos: [],
            price_cents: 950,
            product_number: null,
            shape: 1,
            status: PRODUCT_STATUS.Draft,
            subject: 'dish',
            tag_ids: [],
            term_ids: [],
            title: 'Verzonnen soep',
            vat_class: 'low',
            weight: null,
            ...dish,
        },
        googleId: 'google_1',
        id: DISH_ID,
        isAvailable: true,
        offUntil: null,
        stock: { free: null, held: 0, number: null, ...stock },
        version: 'version_1',
    };
}

export function inventOffer(
    changes: Partial<OfferForOwner> = {},
): OfferForOwner {
    return {
        dish: { id: DISH_ID, name: 'Verzonnen soep' },
        endsAt: '2027-02-10T10:00:00.000Z',
        id: 'price_1',
        listId: 'plist_1',
        listName: 'Verzonnen actie',
        offerCents: 750,
        otherDishes: [],
        priceCents: 950,
        savedState: 'seen_1',
        startsAt: '2027-02-01T10:00:00.000Z',
        state: 'planned',
        wasCents: 950,
        whyNoWasPrice: null,
        ...changes,
    };
}
