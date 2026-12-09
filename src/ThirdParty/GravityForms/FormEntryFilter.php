<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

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

    /** @return list<array{key: string, value: string, operator?: string}> */
    public function fieldFilters(): array
    {
        return match ($this) {
            self::All => [],
            self::Unread => [['key' => 'is_read', 'value' => '0']],
            self::Handled => [FormEntryWorkflow::handledFilter()],
        };
    }
}
