<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

enum NewsletterEventType: string
{
    case Unsubscribed = 'unsubscribed';
}
