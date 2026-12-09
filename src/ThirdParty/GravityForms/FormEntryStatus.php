<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

enum FormEntryStatus: string
{
    case Active = 'active';

    case Spam = 'spam';

    case Trash = 'trash';

    public function label(): string
    {
        return match ($this) {
            self::Active => __('Inbox', 'minomarkt'),
            self::Spam => __('Spam', 'minomarkt'),
            self::Trash => __('Prullenbak', 'minomarkt'),
        };
    }
}
