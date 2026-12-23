<?php

declare(strict_types=1);

namespace App\Forms;

enum FormEntryStatus: string
{
    case Active = 'active';

    case Doubtful = 'doubtful';

    case Spam = 'spam';

    case Trash = 'trash';

    public function label(): string
    {
        return match ($this) {
            self::Active => __('Inbox', 'minomarkt'),
            self::Doubtful => __('Te controleren', 'minomarkt'),
            self::Spam => __('Spam', 'minomarkt'),
            self::Trash => __('Prullenbak', 'minomarkt'),
        };
    }
}
