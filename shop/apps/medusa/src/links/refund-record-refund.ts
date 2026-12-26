import { defineLink } from '@medusajs/framework/utils';
import PaymentModule from '@medusajs/medusa/payment';

import PaymentsModule from '../modules/payments/index.ts';

defineLink(
    {
        linkable: PaymentsModule.linkable.refundRecord,
        field: 'refund_id',
    },
    {
        linkable: PaymentModule.linkable.refund,
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: PaymentModule.linkable.refund,
        field: 'id',
        isList: true,
    },
    {
        ...PaymentsModule.linkable.refundRecord.id,
        primaryKey: 'refund_id',
    },
    { readOnly: true },
);
