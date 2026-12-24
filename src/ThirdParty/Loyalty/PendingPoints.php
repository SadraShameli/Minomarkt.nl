<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

use App\Core\Config\OptionsRepository;
use App\Order\OrderStatus;

final class PendingPoints
{
    public static function forOrder(\WC_Order $order): int
    {
        $config = OptionsRepository::instance()->loyalty();
        if (
            !$config->isEnabled()
            || (int) $order->get_customer_id() <= 0
            || !$order->has_status(OrderStatus::activeValues())
            || self::earnedFor($order) > 0
        ) {
            return 0;
        }

        return max(0, (int) round((new PointsCalculator($config))->forOrder($order) * OrderLifecycleClassifier::classify($order)->retainedFraction()));
    }

    public static function earnedFor(\WC_Order $order): int
    {
        return max(0, LoyaltyAccount::loadFor((int) $order->get_customer_id())->netPointsForOrder(
            (int) $order->get_id(),
            LedgerEntryType::Earned,
            LedgerEntryType::Reversed,
        ));
    }

    /**
     * @return list<PendingOrderPoints>
     */
    public static function forUser(int $userId): array
    {
        if ($userId <= 0 || !OptionsRepository::instance()->loyalty()->isEnabled()) {
            return [];
        }

        $orders = wc_get_orders([
            'customer_id' => $userId,
            'status' => OrderStatus::activeValues(),
            'orderby' => 'date',
            'order' => 'DESC',
            'limit' => -1,
        ]);

        $pending = [];
        foreach (is_array($orders) ? $orders : [] as $order) {
            if (!$order instanceof \WC_Order) {
                continue;
            }

            $points = self::forOrder($order);
            if ($points > 0) {
                $pending[] = new PendingOrderPoints($order, $points);
            }
        }

        return $pending;
    }
}
