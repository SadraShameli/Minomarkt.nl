<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

final class CustomerRegistrationAlreadyActive extends \LogicException
{
    public function __construct()
    {
        parent::__construct('A verified customer registration is already active.');
    }
}
