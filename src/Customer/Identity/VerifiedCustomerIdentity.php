<?php

declare(strict_types=1);

namespace App\Customer\Identity;

final readonly class VerifiedCustomerIdentity
{
    public function __construct(public string $email, public string $givenName, public string $familyName)
    {
    }
}
