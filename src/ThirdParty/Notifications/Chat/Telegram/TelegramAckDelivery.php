<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

enum TelegramAckDelivery
{
    case None;

    case SourceChat;

    case EditSource;

    case Private;

    case Direct;

    case Dismiss;
}
