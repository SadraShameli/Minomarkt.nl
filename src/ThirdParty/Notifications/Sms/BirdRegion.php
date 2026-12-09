<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Sms;

enum BirdRegion: string
{
    case Eu1 = 'eu1';
    case Us1 = 'us1';

    public static function fromApiKey(string $apiKey): ?self
    {
        if (preg_match('/^bk_([a-z0-9]+)_/', $apiKey, $matches) !== 1) {
            return null;
        }

        return self::tryFrom($matches[1]);
    }

    public function messagesUrl(): string
    {
        return sprintf('https://%s.platform.bird.com/v1/sms/messages', $this->value);
    }
}
