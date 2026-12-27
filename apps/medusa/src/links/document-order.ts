import { defineLink } from '@medusajs/framework/utils';
import OrderModule from '@medusajs/medusa/order';

import DocumentsModule from '../modules/documents/index.ts';

defineLink(
    {
        linkable: DocumentsModule.linkable.document,
        field: 'order_id',
    },
    {
        linkable: OrderModule.linkable.order,
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: OrderModule.linkable.order,
        field: 'id',
        isList: true,
    },
    {
        ...DocumentsModule.linkable.document.id,
        primaryKey: 'order_id',
    },
    { readOnly: true },
);
