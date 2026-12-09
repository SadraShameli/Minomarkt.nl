<?php

declare(strict_types=1);

namespace App\Customer;

final class EmailOptOutList
{
    public static function contains(string $email): bool
    {
        return MarketingSuppressionList::contains(MarketingChannel::Email, $email);
    }

    public static function add(string $email): void
    {
        MarketingSuppressionList::add(MarketingChannel::Email, $email);
    }
}
