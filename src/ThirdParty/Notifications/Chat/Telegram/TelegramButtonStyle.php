<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

enum TelegramButtonStyle: string
{
    case Primary = 'primary';

    case Success = 'success';
}
