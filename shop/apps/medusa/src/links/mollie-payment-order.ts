import { defineLink } from '@medusajs/framework/utils';
import OrderModule from '@medusajs/medusa/order';

import PaymentsModule from '../modules/payments/index.ts';

defineLink(
    {
        linkable: PaymentsModule.linkable.molliePayment,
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
        ...PaymentsModule.linkable.molliePayment.id,
        primaryKey: 'order_id',
    },
    { readOnly: true },
);
