<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

enum NewsletterSyncResult: string
{
    case Synced = 'synced';
    case Invited = 'invited';
    case Busy = 'busy';
    case Failed = 'failed';
    case Unavailable = 'unavailable';
}
