import { defineLink } from '@medusajs/framework/utils';
import PaymentModule from '@medusajs/medusa/payment';

import PaymentsModule from '../modules/payments/index.ts';

defineLink(
    {
        linkable: PaymentsModule.linkable.molliePayment,
        field: 'payment_session_id',
    },
    {
        linkable: PaymentModule.linkable.paymentSession,
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: PaymentModule.linkable.paymentSession,
        field: 'id',
        isList: true,
    },
    {
        ...PaymentsModule.linkable.molliePayment.id,
        primaryKey: 'payment_session_id',
        alias: 'session_payment',
    },
    { readOnly: true },
);
