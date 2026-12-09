<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Actor\AdminRole;

enum StatsPeriod: string
{
    case Today = 'd';

    case Week = 'w';

    case Month = 'm';

    case AllTime = 'all';

    case Custom = 'range';

    public function label(): string
    {
        return match ($this) {
            self::Today => __('Vandaag', 'minomarkt'),
            self::Week => __('7 dagen', 'minomarkt'),
            self::Month => __('30 dagen', 'minomarkt'),
            self::AllTime => __('Totaal', 'minomarkt'),
            self::Custom => __('Periode…', 'minomarkt'),
        };
    }

    public function phrase(): string
    {
        return match ($this) {
            self::Today => __('vandaag', 'minomarkt'),
            self::Week => __('laatste 7 dagen', 'minomarkt'),
            self::Month => __('laatste 30 dagen', 'minomarkt'),
            self::AllTime => __('in de bestelgeschiedenis', 'minomarkt'),
            self::Custom => __('in deze periode', 'minomarkt'),
        };
    }

    public function days(): ?int
    {
        return match ($this) {
            self::Today => 1,
            self::Week => 7,
            self::Month => 30,
            self::AllTime, self::Custom => null,
        };
    }

    public function minRole(): AdminRole
    {
        return match ($this) {
            self::Today => AdminRole::Staff,
            self::Week, self::Month, self::AllTime, self::Custom => AdminRole::Owner,
        };
    }

    public static function fromArgument(string $argument): self
    {
        $argument = strtolower(trim($argument));

        return self::tryFrom($argument) ?? (preg_match('/^\d{4}-\d{2}-\d{2}/', $argument) === 1 ? self::Custom : self::Today);
    }
}
