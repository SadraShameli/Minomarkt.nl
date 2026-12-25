<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Account\ReorderLink;

final class OrderPayContext
{
    /**
     * @param array<string, \WC_Payment_Gateway> $gateways
     * @return array{receipt: OrderReceipt, payment: array<string, mixed>, canPay: bool, closedExplanation: string, reorderUrl: string}
     */
    public static function build(\WC_Order $order, array $gateways, string $buttonText): array
    {
        $status = CustomerOrderStatus::of($order);

        return [
            'receipt' => OrderReceipt::of($order),
            'payment' => PaymentContext::forOrder($order, $gateways, $buttonText),
            'canPay' => $status->standing === PaymentStanding::Payable,
            'closedExplanation' => $status->explanation,
            'reorderUrl' => $status->standing->needsNewOrder() ? ReorderLink::url($order) : '',
        ];
    }
}
