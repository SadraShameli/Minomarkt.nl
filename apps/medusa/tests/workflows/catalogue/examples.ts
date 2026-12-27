import { ProductStatus } from '@medusajs/framework/utils';
import { DishUnit, VersionSubject } from '@minomarkt/shared/values/catalogue';
import { VatClass } from '@minomarkt/shared/values/order';

import type { DishVersion } from '~/workflows/catalogue/write-version';

export const dish: DishVersion = {
    allow_backorder: false,
    category_ids: ['pcat_invented'],
    choice_groups: [],
    choices: [],
    description: null,
    details: {
        deposit_cents: 0,
        extras: [],
        hidden: false,
        low_stock_at: null,
        mail_note: null,
        one_per_order: false,
        order_until: null,
        packaged: null,
        position: 0,
        preorder_day: null,
        publish_at: null,
        related_address: null,
        related_button: null,
        related_new_tab: false,
        related_text: null,
        related_title: null,
        search_description: null,
        search_title: null,
        unit: DishUnit.Piece,
        usage_text: null,
    },
    handle: 'verzonnen-gerecht',
    photos: [],
    price_cents: 950,
    product_number: null,
    shape: 1,
    status: ProductStatus.DRAFT,
    subject: VersionSubject.Dish,
    subtitle: null,
    tag_ids: [],
    term_ids: [],
    title: 'Verzonnen gerecht',
    vat_class: VatClass.Low,
    weight: null,
};
