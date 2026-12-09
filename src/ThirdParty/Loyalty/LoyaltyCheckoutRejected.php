<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

final class LoyaltyCheckoutRejected extends \RuntimeException
{
    public static function because(CheckoutRejectionReason $reason): self
    {
        return new self($reason->customerMessage());
    }
}
