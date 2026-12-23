<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

enum ContactStanding: string
{
    case Subscribed = 'subscribed';
    case Unsubscribed = 'unsubscribed';
    case Unknown = 'unknown';
}
