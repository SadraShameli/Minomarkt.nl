<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\OAuth;

enum GoogleScope: string
{
    case BusinessProfile = 'https://www.googleapis.com/auth/business.manage';

    case Analytics = 'https://www.googleapis.com/auth/analytics.readonly';

    case SearchConsole = 'https://www.googleapis.com/auth/webmasters.readonly';
}
