import { defineLink } from '@medusajs/framework/utils';
import OrderModule from '@medusajs/medusa/order';

import PrintingModule from '../modules/printing/index.ts';

defineLink(
    {
        linkable: PrintingModule.linkable.printJob,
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
        ...PrintingModule.linkable.printJob.id,
        primaryKey: 'order_id',
    },
    { readOnly: true },
);
