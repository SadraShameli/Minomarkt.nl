import { MedusaService } from '@medusajs/framework/utils';

import { CashPayment } from './models/cash-payment';
import { Chargeback } from './models/chargeback';
import { MollieMessage } from './models/mollie-message';
import { MolliePayment } from './models/mollie-payment';
import { RefundRecord } from './models/refund-record';

export class PaymentsService extends MedusaService({
    CashPayment,
    Chargeback,
    MollieMessage,
    MolliePayment,
    RefundRecord,
}) {}
