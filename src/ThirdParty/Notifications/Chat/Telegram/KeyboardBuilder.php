<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Product\Availability\AvailabilityTarget;

final class KeyboardBuilder
{
    public static function signature(string $action, string $subject, TelegramChannelConfig $channel): string
    {
        return substr(hash_hmac('sha256', $action . '|' . $subject, $channel->secretToken), 0, 8);
    }

    public static function availabilitySignature(
        AvailabilityAction $action,
        AvailabilityTarget $target,
        TelegramChannelConfig $channel,
    ): string {
        return self::signature($action->value, $target->key() . '|' . $target->version(), $channel);
    }
}
