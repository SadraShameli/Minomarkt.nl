<?php

declare(strict_types=1);

namespace App\Customer;

final class PasswordStateUnavailable extends \RuntimeException
{
    public function __construct(int $userId)
    {
        parent::__construct(sprintf('Cannot persist generated-password state for customer %d.', $userId));
    }
}
