<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter\Brevo;

use App\ThirdParty\Newsletter\NewsletterEventType;

enum BrevoWireEvent: string
{
    case Unsubscribe = 'unsubscribe';

    public function toGeneric(): NewsletterEventType
    {
        return match ($this) {
            self::Unsubscribe => NewsletterEventType::Unsubscribed,
        };
    }
}
