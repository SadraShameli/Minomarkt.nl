<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

enum FlashEvent: string
{
    case Login = 'login';
    case ReviewSubmit = 'review_submit';
    case SignUp = 'sign_up';
}
