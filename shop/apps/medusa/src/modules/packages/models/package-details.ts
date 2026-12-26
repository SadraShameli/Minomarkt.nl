import { model } from '@medusajs/framework/utils';
import { PriceRule } from '@minomarkt/shared/values/catalogue';

export const PackageDetails = model
    .define('package_details', {
        id: model.id({ prefix: 'packdet' }).primaryKey(),
        product_id: model.text().unique(),
        subtitle: model.text().nullable(),
        square_photo: model
            .json<{ photo_id: string; address: string }>()
            .nullable(),
        price_rule: model.enum(PriceRule).default(PriceRule.Sum),
        value: model.number().default(0),
        position: model.number().default(0),
        publish_at: model.dateTime().nullable(),
        search_title: model.text().nullable(),
        search_description: model.text().nullable(),
        sales_rank: model.number().nullable(),
    })
    .indexes([
        { on: ['position'] },
        { on: ['publish_at'], where: 'publish_at IS NOT NULL' },
        { on: ['sales_rank'], where: 'sales_rank IS NOT NULL' },
    ]);
