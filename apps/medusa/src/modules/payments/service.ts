import { MedusaService } from '@medusajs/framework/utils';

import { CashPayment } from './models/cash-payment.ts';
import { Chargeback } from './models/chargeback.ts';
import { MollieMessage } from './models/mollie-message.ts';
import { MolliePayment } from './models/mollie-payment.ts';
import { RefundRecord } from './models/refund-record.ts';

export class PaymentsService extends MedusaService({
    CashPayment,
    Chargeback,
    MollieMessage,
    MolliePayment,
    RefundRecord,
}) {}
