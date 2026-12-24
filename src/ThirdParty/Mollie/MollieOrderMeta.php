<?php

declare(strict_types=1);

namespace App\ThirdParty\Mollie;

enum MollieOrderMeta: string
{
    case PaymentId = '_mollie_payment_id';

    case OrderReference = '_mollie_order_id';

    case CreatingGateway = '_mollie_payment_method';

    case CancelledPaymentId = '_mollie_cancelled_payment_id';

    case Settled = '_mollie_paid_and_processed';
}
