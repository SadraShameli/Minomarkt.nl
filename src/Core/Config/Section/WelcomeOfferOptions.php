<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

final readonly class WelcomeOfferOptions
{
    public const string FIELD_ENABLED = 'welcome_offer_enabled';

    public const string FIELD_COUPON = 'welcome_offer_coupon';

    public const string FIELD_PAGE = 'welcome_offer_page';

    /**
     * @param array<string, mixed> $data
     */
    public function __construct(private array $data)
    {
    }

    public function isEnabled(): bool
    {
        return !empty($this->data[self::FIELD_ENABLED]);
    }

    public function couponCode(): string
    {
        $code = $this->data[self::FIELD_COUPON] ?? '';

        return is_string($code) ? wc_format_coupon_code($code) : '';
    }

    public function landingPageId(): int
    {
        $page = $this->data[self::FIELD_PAGE] ?? 0;

        return is_numeric($page) ? (int) $page : 0;
    }
}
