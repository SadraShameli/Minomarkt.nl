<?php

declare(strict_types=1);

namespace App\Order;

final readonly class OrderOrigin
{
    private const MAX_DETAIL_LENGTH = 80;

    private const SOURCE_TYPE_ADMIN = 'admin';

    private const SOURCE_TYPE_TYPEIN = 'typein';

    private const SOURCE_TYPE_UTM = 'utm';

    private const SOURCE_TYPE_ORGANIC = 'organic';

    private const SOURCE_TYPE_REFERRAL = 'referral';

    private const GOOGLE_SOURCES = ['google'];

    private const GOOGLE_BUSINESS_MEDIUMS = ['gbp', 'maps', 'local'];

    private const GOOGLE_ADS_MEDIUMS = ['cpc', 'ppc', 'paid', 'ads'];

    private const QR_SOURCES = ['qr'];

    private const INSTAGRAM_SOURCES = ['instagram', 'ig'];

    private const FACEBOOK_SOURCES = ['facebook', 'fb'];

    private const TIKTOK_SOURCES = ['tiktok'];

    private const EMAIL_MEDIUMS = ['email'];

    private const INSTAGRAM_HOSTS = ['instagram.com'];

    private const FACEBOOK_HOSTS = ['facebook.com', 'fb.com', 'fb.me'];

    private const TIKTOK_HOSTS = ['tiktok.com'];

    public function __construct(
        public OrderSource $source,
        public string $detail = '',
    ) {
    }

    public static function fromOrder(\WC_Order $order): self
    {
        if (self::meta($order, OrderMeta::ORDER_ORIGIN) === OrderSource::ReorderLink->value) {
            return new self(OrderSource::ReorderLink);
        }

        return match (self::meta($order, AttributionMeta::SOURCE_TYPE)) {
            self::SOURCE_TYPE_ADMIN => new self(OrderSource::Admin),
            self::SOURCE_TYPE_TYPEIN => new self(OrderSource::Direct),
            self::SOURCE_TYPE_UTM => self::fromUtm($order),
            self::SOURCE_TYPE_ORGANIC => new self(
                OrderSource::SearchEngine,
                self::clip(self::meta($order, AttributionMeta::UTM_SOURCE)),
            ),
            self::SOURCE_TYPE_REFERRAL => self::fromReferrer(self::meta($order, AttributionMeta::REFERRER)),
            default => new self(OrderSource::Unknown),
        };
    }

    public function label(): string
    {
        if ($this->detail === '') {
            return $this->source->label();
        }

        return $this->source->label() . ' · ' . $this->detail;
    }

    private static function fromUtm(\WC_Order $order): self
    {
        $source = self::meta($order, AttributionMeta::UTM_SOURCE);
        $medium = self::meta($order, AttributionMeta::UTM_MEDIUM);
        $campaign = self::meta($order, AttributionMeta::UTM_CAMPAIGN);
        $sourceKey = strtolower($source);
        $mediumKey = strtolower($medium);
        $isGoogle = in_array($sourceKey, self::GOOGLE_SOURCES, true);

        $matched = match (true) {
            $isGoogle && in_array($mediumKey, self::GOOGLE_BUSINESS_MEDIUMS, true) => OrderSource::GoogleBusiness,
            $isGoogle && in_array($mediumKey, self::GOOGLE_ADS_MEDIUMS, true) => OrderSource::GoogleAds,
            in_array($sourceKey, self::QR_SOURCES, true) => OrderSource::QrCode,
            in_array($sourceKey, self::INSTAGRAM_SOURCES, true) => OrderSource::Instagram,
            in_array($sourceKey, self::FACEBOOK_SOURCES, true) => OrderSource::Facebook,
            in_array($sourceKey, self::TIKTOK_SOURCES, true) => OrderSource::TikTok,
            in_array($mediumKey, self::EMAIL_MEDIUMS, true) => OrderSource::Email,
            default => OrderSource::Campaign,
        };

        $parts = $matched === OrderSource::Campaign ? [$source, $medium, $campaign] : [$medium, $campaign];
        $filled = array_filter($parts, static fn (string $part): bool => $part !== '');

        return new self($matched, self::clip(implode(' / ', $filled)));
    }

    private static function fromReferrer(string $referrer): self
    {
        $host = wp_parse_url($referrer, PHP_URL_HOST);
        $host = is_string($host) ? strtolower($host) : '';

        $matched = match (true) {
            self::hostMatches($host, self::INSTAGRAM_HOSTS) => OrderSource::Instagram,
            self::hostMatches($host, self::FACEBOOK_HOSTS) => OrderSource::Facebook,
            self::hostMatches($host, self::TIKTOK_HOSTS) => OrderSource::TikTok,
            default => OrderSource::Referral,
        };

        return new self($matched, self::clip($host));
    }

    /**
     * @param list<string> $domains
     */
    private static function hostMatches(string $host, array $domains): bool
    {
        foreach ($domains as $domain) {
            if ($host === $domain || str_ends_with($host, '.' . $domain)) {
                return true;
            }
        }

        return false;
    }

    private static function meta(\WC_Order $order, AttributionMeta|OrderMeta $key): string
    {
        $value = $order->get_meta($key->value);

        return is_scalar($value) ? sanitize_text_field((string) $value) : '';
    }

    private static function clip(string $value): string
    {
        if (mb_strlen($value, 'UTF-8') <= self::MAX_DETAIL_LENGTH) {
            return $value;
        }

        return mb_substr($value, 0, self::MAX_DETAIL_LENGTH, 'UTF-8') . '…';
    }
}
