import { model } from '@medusajs/framework/utils';

export const PackageItem = model
    .define('package_item', {
        id: model.id({ prefix: 'packitem' }).primaryKey(),
        package_id: model.text(),
        product_id: model.text(),
        amount: model.number().default(1),
        position: model.number().default(0),
    })
    .indexes([
        { on: ['package_id', 'position'] },
        { on: ['product_id'] },
    ]);
