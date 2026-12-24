<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

enum AuthError: string
{
    public const string PARAMETER = 'mino_auth_error';

    case Expired = 'expired';
    case Used = 'used';
    case Invalid = 'invalid';
    case SignedOut = 'signed_out';
}
