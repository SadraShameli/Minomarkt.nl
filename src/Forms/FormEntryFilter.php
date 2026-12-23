<?php

declare(strict_types=1);

namespace App\Forms;

enum FormEntryFilter: string
{
    case All = 'all';
    case Unread = 'unread';
    case Handled = 'handled';

    public function label(): string
    {
        return match ($this) {
            self::All => __('Alle inzendingen', 'minomarkt'),
            self::Unread => __('Ongelezen', 'minomarkt'),
            self::Handled => __('Afgehandeld', 'minomarkt'),
        };
    }

    public function column(): ?string
    {
        return match ($this) {
            self::All => null,
            self::Unread => 'is_read',
            self::Handled => 'is_handled',
        };
    }

    public function value(): int
    {
        return $this === self::Handled ? 1 : 0;
    }
}
