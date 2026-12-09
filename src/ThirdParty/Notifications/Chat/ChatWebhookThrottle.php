<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;

final class ChatWebhookThrottle
{
    public static function exceedsVolume(ChatPlatform $platform): bool
    {
        return FixedWindowLimiter::tooManyRequests(RateLimitScope::ChatWebhookVolume, self::subject($platform));
    }

    public static function blocksAuthentication(ChatPlatform $platform): bool
    {
        return FixedWindowLimiter::isLimited(RateLimitScope::ChatWebhookAuthFail, self::subject($platform));
    }

    public static function recordAuthenticationFailure(ChatPlatform $platform): void
    {
        FixedWindowLimiter::hit(RateLimitScope::ChatWebhookAuthFail, self::subject($platform));
    }

    private static function subject(ChatPlatform $platform): string
    {
        return $platform->value . '_' . ClientAddress::forRateLimiting();
    }
}
