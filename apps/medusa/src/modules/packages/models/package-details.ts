import { model } from '@medusajs/framework/utils';
import { PriceRule } from '@minomarkt/shared/values/catalogue';

export const PackageDetails = model
    .define('package_details', {
        id: model.id({ prefix: 'packdet' }).primaryKey(),
        product_id: model.text().unique(),
        subtitle: model.text().translatable().nullable(),
        square_photo: model
            .json<{ photo_id: string; address: string }>()
            .nullable(),
        price_rule: model.enum(PriceRule).default(PriceRule.Sum),
        value: model.number().default(0),
        position: model.number().default(0),
        publish_at: model.dateTime().nullable(),
        search_title: model.text().translatable().nullable(),
        search_description: model.text().translatable().nullable(),
        sales_rank: model.number().nullable(),
    })
    .indexes([{ on: ['publish_at'], where: 'publish_at IS NOT NULL' }]);
