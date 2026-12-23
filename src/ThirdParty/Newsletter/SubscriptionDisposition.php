<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

enum SubscriptionDisposition: string
{
    case Accepted = 'accepted';
    case Invited = 'invited';
    case Retryable = 'retryable';
    case Rejected = 'rejected';
}
