<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

use App\Core\Config\Section\LoyaltyOptions;
use App\ThirdParty\Woo\DepositFee;

final readonly class PointsCalculator
{
    public function __construct(private LoyaltyOptions $config)
    {
    }

    public function forCart(\WC_Cart $cart): int
    {
        return $this->points((float) $cart->get_total('edit') - DepositFee::cartDepositTotal($cart));
    }

    public function forOrder(\WC_Order $order): int
    {
        return $this->points((float) $order->get_total() - DepositFee::orderDepositTotal($order));
    }

    private function points(float $paid): int
    {
        $amount = max(0.0, round($paid, wc_get_price_decimals()));

        return $this->config->rounding()->apply(round($amount * $this->config->earnRate(), 6));
    }
}
