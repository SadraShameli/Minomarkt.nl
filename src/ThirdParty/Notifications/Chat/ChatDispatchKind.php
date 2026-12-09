<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

enum ChatDispatchKind
{
    case OrderEvent;

    case OrderRefresh;

    case StaffBroadcast;

    public function postsNewMessages(): bool
    {
        return $this !== self::OrderRefresh;
    }
}
