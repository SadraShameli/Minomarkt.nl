<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

use App\Order\Order;
use App\Order\OrderStatus;
use App\ThirdParty\Loyalty\LoyaltyAccount;
use App\ThirdParty\Loyalty\OrderLedgerPosition;
use App\ThirdParty\Loyalty\PendingPoints;
use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;

final class OrderPointsView
{
    private const array ENDED = [
        OrderStatus::NO_SHOW->value,
        OrderStatus::CANCELLED->value,
        WcOrderStatus::REFUNDED,
        WcOrderStatus::FAILED,
    ];

    /**
     * @return list<string>
     */
    public static function sentencesOf(\WC_Order $order): array
    {
        $pending = PendingPoints::forOrder($order);
        if ($pending > 0) {
            return [sprintf(_n('Je spaart %d Mino Punt zodra deze bestelling is opgehaald.', 'Je spaart %d Mino Punten zodra deze bestelling is opgehaald.', $pending, 'minomarkt'), $pending)];
        }

        if (Order::from($order)->isHandedOver()) {
            $earned = PendingPoints::earnedFor($order);

            return $earned > 0
                ? [sprintf(_n('Je hebt %d Mino Punt gespaard met deze bestelling.', 'Je hebt %d Mino Punten gespaard met deze bestelling.', $earned, 'minomarkt'), $earned)]
                : [];
        }

        return $order->has_status(self::ENDED) ? self::returned($order) : [];
    }

    /**
     * @return list<string>
     */
    private static function returned(\WC_Order $order): array
    {
        $position = OrderLedgerPosition::of(LoyaltyAccount::loadFor((int) $order->get_customer_id()), (int) $order->get_id());
        $reversed = $position->earnedPeak - $position->earned;
        $restored = $position->commitmentPeak - $position->committed;
        $sentences = [];
        if ($reversed > 0) {
            $sentences[] = sprintf(_n('%d gespaarde Mino Punt van deze bestelling is teruggedraaid.', '%d gespaarde Mino Punten van deze bestelling zijn teruggedraaid.', $reversed, 'minomarkt'), $reversed);
        }
        if ($restored > 0) {
            $sentences[] = sprintf(_n('%d ingewisselde Mino Punt is teruggeboekt.', '%d ingewisselde Mino Punten zijn teruggeboekt.', $restored, 'minomarkt'), $restored);
        }

        return $sentences;
    }
}
