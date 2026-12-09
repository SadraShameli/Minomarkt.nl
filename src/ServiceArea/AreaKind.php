<?php

declare(strict_types=1);

namespace App\ServiceArea;

enum AreaKind: string
{
    case District = 'district';
    case Town = 'town';

    public function label(): string
    {
        return match ($this) {
            self::District => __('Wijk', 'minomarkt'),
            self::Town => __('Plaats', 'minomarkt'),
        };
    }

    public function groupHeading(string $city): string
    {
        return match ($this) {
            self::District => sprintf(__('Wijken in %s', 'minomarkt'), $city),
            self::Town => __('Plaatsen in de omgeving', 'minomarkt'),
        };
    }

    /**
     * @return array<string, string>
     */
    public static function choices(): array
    {
        $choices = [];
        foreach (self::cases() as $kind) {
            $choices[$kind->value] = $kind->label();
        }

        return $choices;
    }
}
