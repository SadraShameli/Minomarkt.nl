<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Bootable;

final class CouponErrorTexts implements Bootable
{
    public function boot(): void
    {
        add_filter('woocommerce_coupon_error', [$this, 'describe'], 10, 3);
    }

    public function describe(mixed $message, mixed $errorCode, mixed $coupon): string
    {
        $message = is_string($message) ? $message : '';
        $code = is_numeric($errorCode) ? (int) $errorCode : 0;
        $text = self::text($code);
        if ($text === null || !$coupon instanceof \WC_Coupon) {
            return $message;
        }

        return sprintf(
            $text,
            esc_html($coupon->get_code()),
            wc_price((float) ($code === \WC_Coupon::E_WC_COUPON_MAX_SPEND_LIMIT_MET ? $coupon->get_maximum_amount() : $coupon->get_minimum_amount())),
        );
    }

    private static function text(int $code): ?string
    {
        return match ($code) {
            \WC_Coupon::E_WC_COUPON_NOT_EXIST => __('Kortingscode "%1$s" bestaat niet.', 'minomarkt'),
            \WC_Coupon::E_WC_COUPON_INVALID_FILTERED => __('Kortingscode "%1$s" is niet geldig.', 'minomarkt'),
            \WC_Coupon::E_WC_COUPON_INVALID_REMOVED => __('Kortingscode "%1$s" is niet geldig en is uit je bestelling gehaald.', 'minomarkt'),
            \WC_Coupon::E_WC_COUPON_NOT_YOURS_REMOVED => __('Vul bij het afrekenen een geldig e-mailadres in om kortingscode "%1$s" te gebruiken.', 'minomarkt'),
            \WC_Coupon::E_WC_COUPON_ALREADY_APPLIED => __('Kortingscode "%1$s" is al toegepast.', 'minomarkt'),
            \WC_Coupon::E_WC_COUPON_ALREADY_APPLIED_INDIV_USE_ONLY => __('Kortingscode "%1$s" is al toegepast en werkt niet samen met een andere kortingscode.', 'minomarkt'),
            \WC_Coupon::E_WC_COUPON_USAGE_LIMIT_REACHED => __('Kortingscode "%1$s" is al zo vaak gebruikt als mag.', 'minomarkt'),
            \WC_Coupon::E_WC_COUPON_USAGE_LIMIT_COUPON_STUCK,
            \WC_Coupon::E_WC_COUPON_USAGE_LIMIT_COUPON_STUCK_GUEST => __('Kortingscode "%1$s" is al zo vaak gebruikt als mag. Probeer het later opnieuw of neem contact met ons op.', 'minomarkt'),
            \WC_Coupon::E_WC_COUPON_EXPIRED => __('Kortingscode "%1$s" is verlopen.', 'minomarkt'),
            \WC_Coupon::E_WC_COUPON_MIN_SPEND_LIMIT_NOT_MET => __('Kortingscode "%1$s" geldt vanaf %2$s.', 'minomarkt'),
            \WC_Coupon::E_WC_COUPON_MAX_SPEND_LIMIT_MET => __('Kortingscode "%1$s" geldt tot en met %2$s.', 'minomarkt'),
            \WC_Coupon::E_WC_COUPON_NOT_APPLICABLE => __('Kortingscode "%1$s" geldt niet voor de producten in je winkelmandje.', 'minomarkt'),
            \WC_Coupon::E_WC_COUPON_NOT_VALID_SALE_ITEMS => __('Kortingscode "%1$s" geldt niet voor producten in de aanbieding.', 'minomarkt'),
            \WC_Coupon::E_WC_COUPON_EXCLUDED_PRODUCTS,
            \WC_Coupon::E_WC_COUPON_EXCLUDED_CATEGORIES,
            \WC_Brands_Coupons::E_WC_COUPON_EXCLUDED_BRANDS => __('Kortingscode "%1$s" geldt niet voor alle producten in je winkelmandje.', 'minomarkt'),
            default => null,
        };
    }
}
