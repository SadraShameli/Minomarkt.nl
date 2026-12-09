<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Http\AbstractAjaxHandler;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Helpers\CartContext;
use App\Helpers\CouponView;
use App\Helpers\LoyaltySummary;
use App\ThirdParty\Loyalty\LoyaltyCouponCode;
use Timber\Timber;

final class CouponAjax extends AbstractAjaxHandler
{
    public function boot(): void
    {
        add_action('wp_ajax_mino_coupon_apply', [$this, 'handleApply']);
        add_action('wp_ajax_nopriv_mino_coupon_apply', [$this, 'handleApply']);
        add_action('wp_ajax_mino_coupon_remove', [$this, 'handleRemove']);
        add_action('wp_ajax_nopriv_mino_coupon_remove', [$this, 'handleRemove']);
    }

    public function handleApply(): void
    {
        $this->verifyNonce();
        self::throttle();

        if (!function_exists('WC') || !WC()->cart instanceof \WC_Cart) {
            wp_send_json_error(['message' => __('Winkelmandje niet beschikbaar.', 'minomarkt')]);
        }

        $code = sanitize_text_field(wp_unslash($_POST['code'] ?? ''));
        if ($code === '') {
            wp_send_json_error(['message' => __('Voer een kortingscode in.', 'minomarkt')]);
        }

        $isLoyaltyCode = LoyaltyCouponCode::fromCode($code) !== null;
        if ($isLoyaltyCode) {
            $code = LoyaltyCouponCode::forUser(get_current_user_id())->value;
        }

        if (WC()->cart->has_discount(wc_format_coupon_code($code))) {
            wc_clear_notices();
            wp_send_json_success(self::buildResponse());
        }

        $result = WC()->cart->add_discount($code);

        if (!$result) {
            $notices = wc_get_notices('error');
            $message = $notices !== []
                ? html_entity_decode(wp_strip_all_tags((string) ($notices[0]['notice'] ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8')
                : __('Ongeldige kortingscode.', 'minomarkt');
            if ($isLoyaltyCode) {
                $message = __('Je Mino Punten kunnen op dit moment niet worden ingewisseld.', 'minomarkt');
            }
            wc_clear_notices();
            wp_send_json_error(['message' => $message] + self::buildResponse());
        }

        wc_clear_notices();
        wp_send_json_success(self::buildResponse());
    }

    public function handleRemove(): void
    {
        $this->verifyNonce();
        self::throttle();

        if (!function_exists('WC') || !WC()->cart instanceof \WC_Cart) {
            wp_send_json_error(['message' => __('Winkelmandje niet beschikbaar.', 'minomarkt')]);
        }

        $code = sanitize_text_field(wp_unslash($_POST['code'] ?? ''));
        if ($code !== '') {
            WC()->cart->remove_coupon($code);
            WC()->cart->calculate_totals();
        }

        wc_clear_notices();
        wp_send_json_success(self::buildResponse());
    }

    private static function throttle(): void
    {
        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::AjaxCoupon, ClientAddress::forRateLimiting())) {
            wp_send_json_error(['message' => RateLimitScope::AjaxCoupon->message()]);
        }
    }

    /**
     * @return array{coupons: array<int, array{code: string, label: string, discountHtml: string}>, couponsHtml: string, discountHtml: string, totalHtml: string, taxLinesHtml: array<string, string>, loyaltyHtml: string}
     */
    private static function buildResponse(): array
    {
        $cart = function_exists('WC') ? WC()->cart : null;
        if (!$cart instanceof \WC_Cart) {
            return ['coupons' => [], 'couponsHtml' => '', 'discountHtml' => '', 'totalHtml' => '', 'taxLinesHtml' => [], 'loyaltyHtml' => ''];
        }

        $taxLines = CartContext::buildTaxLines($cart);
        $taxLinesHtml = [];
        foreach (SummaryVariant::cases() as $variant) {
            $taxLinesHtml[$variant->value] = (string) Timber::compile('components/summary-tax-lines.twig', [
                'taxLines' => $taxLines,
                'block' => $variant->block(),
            ]);
        }

        $coupons = [];
        $couponsHtml = '';
        foreach (CouponView::fromCart($cart) as $couponView) {
            $coupon = $couponView->toArray();
            $coupons[] = $coupon;
            $couponsHtml .= (string) Timber::compile('components/coupon-tag.twig', ['coupon' => $coupon]);
        }

        $discountTotal = CouponView::cartDiscountTotal($cart);

        return [
            'coupons' => $coupons,
            'couponsHtml' => $couponsHtml,
            'discountHtml' => $discountTotal > 0 ? (string) wc_price(-$discountTotal) : '',
            'totalHtml' => (string) $cart->get_total(),
            'taxLinesHtml' => $taxLinesHtml,
            'loyaltyHtml' => (string) Timber::compile('components/loyalty-summary.twig', ['loyalty' => LoyaltySummary::forCart($cart)->toArray()]),
        ];
    }
}
