<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

enum ChatSystemNoticeKind
{
    case ConversationMigrated;

    case BotRemoved;

    case BotPromoted;
}
