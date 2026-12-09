<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

final class ChatHealth
{
    private const PREFIX = 'mino_last_chat_delivery_';

    public static function delivered(ChatPlatform $platform): void
    {
        update_option(self::PREFIX . $platform->value, time(), false);
    }

    public static function lastDelivery(ChatPlatform $platform): ?\DateTimeImmutable
    {
        $timestamp = get_option(self::PREFIX . $platform->value, 0);

        return is_numeric($timestamp) && (int) $timestamp > 0
            ? new \DateTimeImmutable('@' . (int) $timestamp)
            : null;
    }
}
