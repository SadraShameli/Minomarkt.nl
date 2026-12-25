<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Account\ReorderLink;
use App\ThirdParty\Checkout\OrderPayGuard;

final class OrderPayContext
{
    /**
     * @param array<string, \WC_Payment_Gateway> $gateways
     * @return array{receipt: OrderReceipt, payment: array<string, mixed>, canPay: bool, closedExplanation: string, reorderUrl: string}
     */
    public static function build(\WC_Order $order, array $gateways, string $buttonText): array
    {
        return [
            'receipt' => OrderReceipt::of($order),
            'payment' => PaymentContext::forOrder($order, $gateways, $buttonText),
            'canPay' => OrderPayGuard::canPayAgain($order),
            'closedExplanation' => CustomerOrderStatus::closedExplanation($order),
            'reorderUrl' => ReorderLink::url($order),
        ];
    }
}
