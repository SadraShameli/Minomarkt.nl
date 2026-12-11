<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\WelcomeOffer;

use App\Core\Config\OptionsRepository;
use App\Helpers\HtmlText;

final readonly class WelcomeOffer
{
    private const string PERCENT_TYPE = 'percent';

    public function __construct(
        public string $code,
        public string $discount,
        public string $minimumSpend,
        public string $expires,
        public int $landingPageId,
    ) {
    }

    public static function resolve(): ?self
    {
        $options = OptionsRepository::instance()->welcomeOffer();
        if (!$options->isEnabled()) {
            return null;
        }

        $code = $options->couponCode();
        $coupon = $code === '' ? null : new \WC_Coupon($code);
        if ($coupon === null || $coupon->get_id() === 0 || get_post_status($coupon->get_id()) !== 'publish') {
            error_log(sprintf('[Mino WelcomeOffer] Offer is enabled but coupon "%s" does not exist or is not published', $code));

            return null;
        }

        $expires = $coupon->get_date_expires();
        if ($expires !== null && $expires->getTimestamp() < time()) {
            error_log(sprintf('[Mino WelcomeOffer] Coupon "%s" expired on %s', $code, $expires->date('Y-m-d')));

            return null;
        }

        $minimum = (float) $coupon->get_minimum_amount();

        return new self(
            code: $code,
            discount: $coupon->get_discount_type() === self::PERCENT_TYPE
                ? sprintf(__('%s%% korting', 'minomarkt'), wc_format_localized_decimal((string) $coupon->get_amount()))
                : sprintf(__('%s korting', 'minomarkt'), self::price((float) $coupon->get_amount())),
            minimumSpend: $minimum > 0 ? self::price($minimum) : '',
            expires: $expires === null ? '' : (string) wp_date((string) get_option('date_format'), $expires->getTimestamp()),
            landingPageId: $options->landingPageId(),
        );
    }

    /**
     * @return list<string>
     */
    public function orderTerms(): array
    {
        return array_values(array_filter([
            __('Geldt voor je eerste online bestelling bij Mino.', 'minomarkt'),
            $this->minimumSpend !== '' ? sprintf(__('Vanaf %s aan gerechten.', 'minomarkt'), $this->minimumSpend) : '',
        ]));
    }

    /**
     * @return list<string>
     */
    public function conditions(): array
    {
        return array_values(array_filter([
            ...$this->orderTerms(),
            $this->expires !== '' ? sprintf(__('Geldig tot en met %s.', 'minomarkt'), $this->expires) : '',
            __('Alleen bij online bestellen en afhalen, niet in combinatie met andere kortingscodes.', 'minomarkt'),
        ]));
    }

    private static function price(float $amount): string
    {
        return HtmlText::plain(wc_price($amount));
    }
}
