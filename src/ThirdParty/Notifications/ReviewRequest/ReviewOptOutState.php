<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\ReviewRequest;

enum ReviewOptOutState: string
{
    case Confirm = 'confirm';
    case Done = 'done';
    case Failed = 'failed';
}
