import { model } from '@medusajs/framework/utils';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';

export const CatalogueVersion = model
    .define('catalogue_version', {
        id: model.id({ prefix: 'catver' }).primaryKey(),
        subject: model.enum(VersionSubject),
        product_id: model.text(),
        number: model.number(),
        content: model.json(),
        person: model.text().nullable(),
        saved_at: model.dateTime(),
    })
    .indexes([
        { on: ['product_id', 'number'], unique: true },
    ]);
