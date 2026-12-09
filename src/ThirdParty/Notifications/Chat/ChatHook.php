<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

enum ChatHook: string
{
    case StaffBroadcast = 'mino/chat/staff_broadcast';
}
