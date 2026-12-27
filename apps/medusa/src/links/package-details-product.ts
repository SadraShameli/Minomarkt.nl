import { defineLink } from '@medusajs/framework/utils';
import ProductModule from '@medusajs/medusa/product';

import PackagesModule from '../modules/packages/index.ts';

defineLink(
    {
        linkable: PackagesModule.linkable.packageDetails,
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
    },
    {
        ...PackagesModule.linkable.packageDetails.id,
        primaryKey: 'product_id',
    },
    { readOnly: true },
);
