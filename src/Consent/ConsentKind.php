<?php

declare(strict_types=1);

namespace App\Consent;

enum ConsentKind: string
{
    case Functional = 'functional';
    case Statistics = 'statistics';
    case Marketing = 'marketing';

    public function label(): string
    {
        return match ($this) {
            self::Functional => __('Functioneel', 'minomarkt'),
            self::Statistics => __('Statistieken', 'minomarkt'),
            self::Marketing => __('Marketing', 'minomarkt'),
        };
    }

    public function explanation(): string
    {
        return match ($this) {
            self::Functional => __('Nodig om de site te laten werken, zoals je winkelmandje.', 'minomarkt'),
            self::Statistics => sprintf(
                __('%1$s telt bezoekers tot je weigert. %2$s doen dat alleen als je ja zegt.', 'minomarkt'),
                ConsentService::GoogleAnalytics->title(),
                wp_sprintf('%l', ConsentService::measuringAfterYes()),
            ),
            self::Marketing => sprintf(
                __('Maakt een profiel voor reclame, ook op andere sites, en toont %s.', 'minomarkt'),
                ConsentService::GoogleMaps->title(),
            ),
        };
    }

    public function policyExplanation(): string
    {
        return match ($this) {
            self::Functional => __('Nodig om de site te laten werken, zoals uw winkelmandje.', 'minomarkt'),
            self::Statistics => sprintf(
                __('%1$s telt bezoekers tot u weigert. %2$s doen dat alleen als u ja zegt.', 'minomarkt'),
                ConsentService::GoogleAnalytics->title(),
                wp_sprintf('%l', ConsentService::measuringAfterYes()),
            ),
            self::Marketing => $this->explanation(),
        };
    }

    public function isAlwaysOn(): bool
    {
        return $this === self::Functional;
    }

    public function isOnAtStart(): bool
    {
        return $this !== self::Marketing;
    }
}
