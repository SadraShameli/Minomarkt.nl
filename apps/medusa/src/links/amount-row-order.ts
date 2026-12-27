import { defineLink } from '@medusajs/framework/utils';
import OrderModule from '@medusajs/medusa/order';

import LedgerModule from '../modules/ledger/index.ts';

defineLink(
    {
        linkable: LedgerModule.linkable.amountRow,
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
        ...LedgerModule.linkable.amountRow.id,
        primaryKey: 'order_id',
    },
    { readOnly: true },
);
