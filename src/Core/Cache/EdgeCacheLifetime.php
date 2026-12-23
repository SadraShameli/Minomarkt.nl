<?php

declare(strict_types=1);

namespace App\Core\Cache;

final class EdgeCacheLifetime
{
    private static ?int $endsAt = null;

    public static function endBy(int $moment, string $reason): void
    {
        if (self::$endsAt !== null && self::$endsAt <= $moment) {
            return;
        }

        self::$endsAt = $moment;
        do_action('litespeed_control_set_ttl', max(1, $moment - time()), $reason);
    }

    public static function endToday(string $reason): void
    {
        if (!is_user_logged_in()) {
            self::endBy((new \DateTimeImmutable('tomorrow', wp_timezone()))->getTimestamp(), $reason);
        }
    }
}
