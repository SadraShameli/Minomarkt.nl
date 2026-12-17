<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\Analytics;

use App\Analytics\AnalyticsMetric;
use App\Analytics\MetricFormat;

enum VisitorMetric implements AnalyticsMetric
{
    case Visitors;

    case Sessions;

    case GoogleSearch;

    case BusinessProfile;

    case Thuisbezorgd;

    case Direct;

    case Other;

    private const string PROFILE_CAMPAIGN_PREFIX = 'gbp_';

    public static function channel(string $source, string $medium, string $campaign): self
    {
        $source = strtolower($source);

        return match (true) {
            str_starts_with(strtolower($campaign), self::PROFILE_CAMPAIGN_PREFIX) => self::BusinessProfile,
            str_contains($source, 'thuisbezorgd') => self::Thuisbezorgd,
            $source === 'google' && strtolower($medium) === 'organic' => self::GoogleSearch,
            $source === '(direct)' => self::Direct,
            default => self::Other,
        };
    }

    /**
     * @return list<self>
     */
    public static function channels(): array
    {
        return [self::GoogleSearch, self::BusinessProfile, self::Thuisbezorgd, self::Direct, self::Other];
    }

    public function label(): string
    {
        return match ($this) {
            self::Visitors => __('Bezoekers', 'minomarkt'),
            self::Sessions => __('Bezoeken', 'minomarkt'),
            self::GoogleSearch => __('via Google zoeken', 'minomarkt'),
            self::BusinessProfile => __('via Google-bedrijfsprofiel', 'minomarkt'),
            self::Thuisbezorgd => __('via Thuisbezorgd', 'minomarkt'),
            self::Direct => __('direct', 'minomarkt'),
            self::Other => __('overig', 'minomarkt'),
        };
    }

    public function format(): MetricFormat
    {
        return MetricFormat::Count;
    }
}
