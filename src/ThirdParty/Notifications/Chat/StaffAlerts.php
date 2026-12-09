<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

use App\Admin\Screen\Screen;

final class StaffAlerts
{
    public static function broadcast(Screen $screen, ChatTopic $topic): bool
    {
        return apply_filters(ChatHook::StaffBroadcast->value, false, ChatNotificationPayload::staffBroadcast($screen, $topic)) === true;
    }
}
