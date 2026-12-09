<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Sms;

enum SmsPurpose: string
{
    case Ready = 'ready';
    case Delay = 'delay';

    public function label(): string
    {
        return match ($this) {
            self::Ready => __('klaar-melding', 'minomarkt'),
            self::Delay => __('vertraging', 'minomarkt'),
        };
    }
}
