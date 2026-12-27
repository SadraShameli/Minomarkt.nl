import { defineLink } from '@medusajs/framework/utils';
import PaymentModule from '@medusajs/medusa/payment';

import PaymentsModule from '../modules/payments/index.ts';

defineLink(
    {
        linkable: PaymentsModule.linkable.cashPayment,
        field: 'payment_id',
    },
    {
        linkable: PaymentModule.linkable.payment,
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: PaymentModule.linkable.payment,
        field: 'id',
        isList: true,
    },
    {
        ...PaymentsModule.linkable.cashPayment.id,
        primaryKey: 'payment_id',
    },
    { readOnly: true },
);
