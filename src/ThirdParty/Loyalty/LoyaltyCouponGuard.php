<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;
use App\Order\OrderMeta;

final class LoyaltyCouponGuard implements Bootable
{
    private const PRIORITY = 20;

    public function __construct(private readonly OptionsRepository $options = new OptionsRepository())
    {
    }

    public function boot(): void
    {
        add_filter('woocommerce_coupon_is_valid', [$this, 'validateBalance'], self::PRIORITY, 3);
        add_filter('woocommerce_coupon_error', [$this, 'overrideErrorMessage'], self::PRIORITY, 3);
    }

    public function validateBalance(mixed $valid, mixed $coupon, mixed $discounts): bool
    {
        if (!$valid || !$coupon instanceof \WC_Coupon) {
            return (bool) $valid;
        }

        $code = LoyaltyCouponCode::fromCode((string) $coupon->get_code());
        if ($code === null) {
            return true;
        }

        if (!$discounts instanceof \WC_Discounts) {
            return false;
        }

        try {
            $target = $discounts->get_object();

            return $target instanceof \WC_Order
                ? $this->allowsOrder($coupon, $code, $target)
                : $this->allowsCart($coupon, $code, $target);
        } catch (\Throwable $e) {
            error_log(sprintf('[Mino Punten] coupon validation failed: %s', $e->getMessage()));

            return false;
        }
    }

    public function overrideErrorMessage(mixed $message, mixed $errorCode, mixed $coupon): string
    {
        $message = is_string($message) ? $message : '';
        if (!$coupon instanceof \WC_Coupon || LoyaltyCouponCode::fromCode((string) $coupon->get_code()) === null) {
            return $message;
        }

        return match ((int) $errorCode) {
            \WC_Coupon::E_WC_COUPON_INVALID_FILTERED => __('Je Mino Punten-saldo is niet (meer) toereikend voor deze korting.', 'minomarkt'),
            \WC_Coupon::E_WC_COUPON_NOT_EXIST,
            \WC_Coupon::E_WC_COUPON_INVALID_REMOVED => __('Je Mino Punten kunnen op dit moment niet worden ingewisseld.', 'minomarkt'),
            default => $message,
        };
    }

    private function allowsCart(\WC_Coupon $coupon, LoyaltyCouponCode $code, object $target): bool
    {
        $userId = get_current_user_id();
        $amount = (float) $coupon->get_amount();
        if (!$code->belongsTo($userId) || !$this->withinCap($amount, $target)) {
            return false;
        }

        $needed = LoyaltyDiscountAmount::pointsForAmount($amount, $this->options->loyalty()->pointValue());

        return $needed <= LoyaltyAccount::loadFor($userId)->balance();
    }

    private function allowsOrder(\WC_Coupon $coupon, LoyaltyCouponCode $code, \WC_Order $order): bool
    {
        $customerId = (int) $order->get_customer_id();
        if (!$code->belongsTo($customerId)) {
            $this->refuse($order, __('Mino Punten-korting geweigerd: de code hoort niet bij de klant van deze bestelling.', 'minomarkt'));

            return false;
        }

        $amount = (float) $coupon->get_amount();
        if (!$this->withinCap($amount, $order)) {
            $this->refuse($order, __('Mino Punten-korting geweigerd: de korting is hoger dan het ingestelde maximum voor deze bestelling.', 'minomarkt'));

            return false;
        }

        $frozen = (float) $order->get_meta(OrderMeta::LOYALTY_POINT_VALUE->value);
        $needed = LoyaltyDiscountAmount::pointsForAmount($amount, $frozen > 0.0 ? $frozen : $this->options->loyalty()->pointValue());

        LoyaltyAccount::invalidateCache($customerId);
        $account = LoyaltyAccount::loadFor($customerId);
        $available = max(0, $account->rawBalance()) + OrderLedgerPosition::of($account, (int) $order->get_id())->committed;
        if ($needed <= $available) {
            return true;
        }

        $this->refuse($order, sprintf(
            __('Mino Punten-korting geweigerd: onvoldoende saldo (nodig %1$d punten, beschikbaar %2$d punten).', 'minomarkt'),
            $needed,
            $available,
        ));

        return false;
    }

    private function withinCap(float $amount, object $target): bool
    {
        return LoyaltyRedeemCap::allows(
            $amount,
            $target instanceof \WC_Cart || $target instanceof \WC_Order ? $target : null,
            $this->options->loyalty(),
        );
    }

    private function refuse(\WC_Order $order, string $message): void
    {
        if ($order->get_id() > 0) {
            $order->add_order_note($message);
        }
    }
}
