<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Account\ReorderLink;
use App\ThirdParty\Checkout\OrderPayGuard;

final class OrderPayContext
{
    /**
     * @param array<string, \WC_Payment_Gateway> $gateways
     * @return array{order: array<string, mixed>, payment: array<string, mixed>, canPay: bool, reorderUrl: string}
     */
    public static function build(\WC_Order $order, array $gateways, string $buttonText): array
    {
        return [
            'order' => OrderReceiptContext::build($order),
            'payment' => PaymentContext::forOrder($order, $gateways, $buttonText),
            'canPay' => OrderPayGuard::canPayAgain($order),
            'reorderUrl' => ReorderLink::url($order),
        ];
    }
}
