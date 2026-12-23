<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\WelcomeOffer;

use App\Core\Config\OptionsRepository;
use App\Core\Content\PostStatus;
use App\Helpers\HtmlText;
use App\Order\OrderQuery;
use App\ThirdParty\Checkout\CouponLimitPerPerson;
use App\ThirdParty\Notifications\Sms\PhoneNumber;

final readonly class WelcomeOffer
{
    private const string PERCENT_TYPE = 'percent';

    public function __construct(
        public string $code,
        public string $amount,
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
        if ($coupon === null || $coupon->get_id() === 0 || get_post_status($coupon->get_id()) !== PostStatus::Publish->value) {
            error_log(sprintf('[Mino WelcomeOffer] Offer is enabled but coupon "%s" does not exist or is not published', $code));

            return null;
        }

        $expires = $coupon->get_date_expires();
        if ($expires !== null && $expires->getTimestamp() < time()) {
            error_log(sprintf('[Mino WelcomeOffer] Coupon "%s" expired on %s', $code, $expires->date('Y-m-d')));

            return null;
        }

        $minimum = (float) $coupon->get_minimum_amount();
        $amount = $coupon->get_discount_type() === self::PERCENT_TYPE
            ? wc_format_localized_decimal((string) $coupon->get_amount()) . '%'
            : self::price((float) $coupon->get_amount());

        return new self(
            code: $code,
            amount: $amount,
            discount: sprintf(__('%s korting', 'minomarkt'), $amount),
            minimumSpend: $minimum > 0 ? self::price($minimum) : '',
            expires: $expires === null ? '' : (string) wp_date((string) get_option('date_format'), $expires->getTimestamp()),
            landingPageId: $options->landingPageId(),
        );
    }

    /**
     * @return list<string>
     */
    public function conditions(): array
    {
        return array_values(array_filter([
            __('Geldt voor je eerste online bestelling bij Mino.', 'minomarkt'),
            $this->minimumSpend !== '' ? sprintf(__('Vanaf %s aan producten.', 'minomarkt'), $this->minimumSpend) : '',
            $this->expires !== '' ? sprintf(__('Geldig tot en met %s.', 'minomarkt'), $this->expires) : '',
            __('Alleen bij online bestellen en afhalen, niet in combinatie met andere kortingscodes.', 'minomarkt'),
        ]));
    }

    public function isUsedBy(string $email, int $customerId, ?PhoneNumber $phone): bool
    {
        return OrderQuery::idsOfPerson($email, $customerId, $phone, OrderQuery::paidStatuses()) !== []
            || CouponLimitPerPerson::uses($this->code, $email, $customerId, $phone) > 0;
    }

    private static function price(float $amount): string
    {
        return HtmlText::plain(wc_price($amount));
    }
}
