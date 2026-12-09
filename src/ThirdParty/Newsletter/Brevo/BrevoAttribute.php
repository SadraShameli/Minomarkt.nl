<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter\Brevo;

use App\ThirdParty\Newsletter\NewsletterContact;

enum BrevoAttribute: string
{
    case FirstName = 'FIRSTNAME';
    case LastOrderAt = 'LAST_ORDER_AT';
    case OrderCount = 'ORDER_COUNT';

    public function valueFrom(NewsletterContact $contact): string|int|null
    {
        return match ($this) {
            self::FirstName => $contact->firstName !== '' ? $contact->firstName : null,
            self::LastOrderAt => $contact->lastOrderAt?->format('Y-m-d'),
            self::OrderCount => $contact->orderCount,
        };
    }
}
