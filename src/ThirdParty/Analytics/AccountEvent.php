<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

enum AccountEvent: string
{
    case Login = 'login';
    case SignUp = 'sign_up';
}
