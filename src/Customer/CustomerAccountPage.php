<?php

declare(strict_types=1);

namespace App\Customer;

final readonly class CustomerAccountPage
{
    /** @param list<CustomerAccount> $accounts */
    public function __construct(
        public array $accounts,
        public int $page,
        public int $totalPages,
    ) {
    }
}
