<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\ReviewRequest;

use App\Order\OrderStatus;

final class CompletedOrderStart
{
    private const string OPTION = 'mino_review_completed_orders_since';

    public static function fix(): void
    {
        add_option(self::OPTION, (string) time(), '', false);
    }

    public static function admits(\WC_Order $order): bool
    {
        if (!$order->has_status(OrderStatus::COMPLETED->value)) {
            return true;
        }

        $since = (int) get_option(self::OPTION);

        return $since > 0 && $order->get_date_completed()?->getTimestamp() >= $since;
    }
}
