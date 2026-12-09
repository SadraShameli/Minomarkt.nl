<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

enum AuthError: string
{
    case Expired = 'expired';
    case Invalid = 'invalid';
}
