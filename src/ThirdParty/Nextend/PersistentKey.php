<?php

declare(strict_types=1);

namespace App\ThirdParty\Nextend;

enum PersistentKey: string
{
    case Notices = 'notices';
    case Redirect = 'redirect';
}
