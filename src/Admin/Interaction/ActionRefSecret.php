<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\ThirdParty\Notifications\Chat\ChatPlatform;

final class ActionRefSecret
{
    private const CONTEXT = 'mino-chat-action-ref';

    public static function for(ChatPlatform $platform): string
    {
        return hash_hmac('sha256', self::CONTEXT . '|' . $platform->value, wp_salt('auth'));
    }
}
