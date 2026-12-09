<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

enum AvailabilityAction: string
{
    case Off = 'avoff';
    case On = 'avon';

    public function available(): bool
    {
        return $this === self::On;
    }

    public function icon(): string
    {
        return match ($this) {
            self::Off => '⛔',
            self::On => '✅',
        };
    }
}
