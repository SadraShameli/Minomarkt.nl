import { defineLink } from '@medusajs/framework/utils';
import ProductModule from '@medusajs/medusa/product';

import PackagesModule from '../modules/packages/index.ts';

defineLink(
    {
        linkable: PackagesModule.linkable.packageItem,
        field: 'product_id',
    },
    {
        linkable: ProductModule.linkable.product,
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: ProductModule.linkable.product,
        field: 'id',
        isList: true,
    },
    {
        ...PackagesModule.linkable.packageItem.id,
        primaryKey: 'product_id',
        alias: 'in_package',
    },
    { readOnly: true },
);
