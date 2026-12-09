<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

final readonly class ReviewOptions
{
    public const DEFAULT_DELAY_HOURS = 12;

    public const DEFAULT_COOLDOWN_DAYS = 30;

    /**
     * @param array<string, mixed> $data
     */
    public function __construct(private array $data)
    {
    }

    public function googleReviewUrl(): string
    {
        $url = trim((string) ($this->data['review_google_url'] ?? ''));
        $scheme = parse_url($url, PHP_URL_SCHEME);

        if (!is_string($scheme) || strtolower($scheme) !== 'https' || filter_var($url, FILTER_VALIDATE_URL) === false) {
            return '';
        }

        return $url;
    }

    public function requestDelayHours(): int
    {
        $value = $this->data['review_request_delay_hours'] ?? null;

        return is_numeric($value) ? max(1, (int) $value) : self::DEFAULT_DELAY_HOURS;
    }

    public function requestCooldownDays(): int
    {
        $value = $this->data['review_request_cooldown_days'] ?? null;

        return is_numeric($value) ? max(0, (int) $value) : self::DEFAULT_COOLDOWN_DAYS;
    }
}
