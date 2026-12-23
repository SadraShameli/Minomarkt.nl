<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Customer\Address;

final readonly class SavedAddress
{
    public function __construct(
        public Address $address,
        public bool $isSelected,
    ) {
    }
}
