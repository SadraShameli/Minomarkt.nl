<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Bootable;
use App\Core\Http\PostRequest;
use App\Core\WooContext;
use App\ThirdParty\Loyalty\LoyaltyCouponCode;
use App\ThirdParty\Woo\WelcomeOffer\WelcomeOfferRepository;

final class CouponTexts implements Bootable
{
    private const string TYPED_FIELD = 'code';

    public function boot(): void
    {
        add_filter('woocommerce_coupon_message', [$this, 'confirm'], 10, 3);
        add_filter('woocommerce_coupon_error', [$this, 'refuse'], 10, 3);
        if (!is_admin() || wp_doing_ajax()) {
            add_filter('gettext_woocommerce', [$this, 'translate'], 10, 2);
        }
    }

    public function confirm(mixed $message, mixed $messageCode, mixed $coupon): string
    {
        $message = is_string($message) ? $message : '';
        if (!$coupon instanceof \WC_Coupon) {
            return $message;
        }

        $code = $coupon->get_code();
        $isPoints = LoyaltyCouponCode::fromCode($code) !== null;
        $offer = WelcomeOfferRepository::current();
        $isWelcome = !$isPoints && wc_is_same_coupon($code, $offer->code ?? '');

        return match (is_numeric($messageCode) ? (int) $messageCode : 0) {
            \WC_Coupon::WC_COUPON_SUCCESS => match (true) {
                $isPoints => __('Je Mino Punten-korting is toegepast.', 'minomarkt'),
                $isWelcome => sprintf(__('Je welkomstkorting van %s is toegepast.', 'minomarkt'), $offer->amount ?? ''),
                default => sprintf(__('Kortingscode "%s" is toegepast.', 'minomarkt'), esc_html(self::asTyped($code))),
            },
            \WC_Coupon::WC_COUPON_REMOVED => match (true) {
                $isPoints => __('Je Mino Punten-korting is verwijderd.', 'minomarkt'),
                $isWelcome => __('Je welkomstkorting is verwijderd.', 'minomarkt'),
                default => sprintf(__('Kortingscode "%s" is verwijderd.', 'minomarkt'), esc_html(self::asTyped($code))),
            },
            default => $message,
        };
    }

    public function refuse(mixed $message, mixed $errorCode, mixed $coupon): string
    {
        $message = is_string($message) ? $message : '';
        $code = is_numeric($errorCode) ? (int) $errorCode : 0;
        if (!$coupon instanceof \WC_Coupon) {
            return match ($code) {
                \WC_Coupon::E_WC_COUPON_NOT_EXIST => __('Deze kortingscode bestaat niet.', 'minomarkt'),
                \WC_Coupon::E_WC_COUPON_PLEASE_ENTER => __('Voer een kortingscode in.', 'minomarkt'),
                default => $message,
            };
        }

        $text = $code === \WC_Coupon::E_WC_COUPON_INVALID_REMOVED && CouponMinimum::isMissedBy(WooContext::cart(), $coupon)
            ? self::belowMinimum($coupon)
            : self::refusal($code);

        return $text === null ? $message : sprintf(
            $text,
            esc_html(self::asTyped($coupon->get_code())),
            wc_price((float) ($code === \WC_Coupon::E_WC_COUPON_MAX_SPEND_LIMIT_MET ? $coupon->get_maximum_amount() : $coupon->get_minimum_amount())),
        );
    }

    public function translate(string $translation, string $original): string
    {
        return str_contains($original, 'oupon') ? self::own($original) ?? $translation : $translation;
    }

    private static function belowMinimum(\WC_Coupon $coupon): string
    {
        $offer = WelcomeOfferRepository::current();

        return $offer !== null && wc_is_same_coupon($offer->code, $coupon->get_code())
            ? __('Je welkomstkorting geldt vanaf %2$s. Kom je daar weer boven, dan krijg je de korting vanzelf terug.', 'minomarkt')
            : __('Kortingscode "%1$s" geldt vanaf %2$s en is uit je bestelling gehaald.', 'minomarkt');
    }

    private static function asTyped(string $code): string
    {
        $typed = PostRequest::text(self::TYPED_FIELD);

        return wc_is_same_coupon($typed, $code) ? $typed : mb_strtoupper($code);
    }

    private static function own(string $original): ?string
    {
        return match ($original) {
            'Coupon: %s' => __('Kortingscode %s', 'minomarkt'),
            'Remove %s coupon' => __('Verwijder kortingscode %s', 'minomarkt'),
            'Free shipping coupon' => __('Kortingscode voor gratis verzending', 'minomarkt'),
            'Invalid coupon', 'Invalid coupon code', 'Invalid coupon code.' => __('Ongeldige kortingscode.', 'minomarkt'),
            '"%s" is an invalid coupon code.' => __('Kortingscode "%s" bestaat niet.', 'minomarkt'),
            'Coupon code "%s" already applied!',
            'Coupon code "%s" has already been applied.' => __('Kortingscode "%s" is al toegepast.', 'minomarkt'),
            '"%s" has already been applied and cannot be used in conjunction with other coupons.' => __('Kortingscode "%s" is al toegepast en werkt niet samen met een andere kortingscode.', 'minomarkt'),
            'The "%1$s" coupon has been removed from your cart: %2$s' => __('Kortingscode "%1$s" is uit je winkelmandje gehaald: %2$s', 'minomarkt'),
            'Invalid coupons were removed from the cart: "%s"' => __('Deze kortingscodes gelden niet en zijn uit je winkelmandje gehaald: "%s"', 'minomarkt'),
            'Invalid coupons were removed from the order: "%s"' => __('Deze kortingscodes gelden niet en zijn uit je bestelling gehaald: "%s"', 'minomarkt'),
            'Coupon cannot be removed because it is not already applied to the cart.',
            'Coupon does not exist in the cart.' => __('Deze kortingscode zit niet in je winkelmandje.', 'minomarkt'),
            'Coupons are disabled.' => __('Je kunt nu geen kortingscode gebruiken.', 'minomarkt'),
            'Sorry there was a problem removing this coupon.' => __('Deze kortingscode kon niet worden verwijderd.', 'minomarkt'),
            'An unexpected error happened while applying the Coupon %s.' => __('Kortingscode %s kon niet worden toegepast.', 'minomarkt'),
            'Coupon %s was used in another transaction during this checkout, and coupon usage limit is reached. Please remove the coupon and try again.',
            'You have used this coupon %s in another transaction during this checkout, and coupon usage limit is reached. Please remove the coupon and try again.' => __('Kortingscode %s is intussen al gebruikt. Verwijder de code en probeer het opnieuw.', 'minomarkt'),
            default => null,
        };
    }

    private static function refusal(int $code): ?string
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
