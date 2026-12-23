<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

enum FlashEvent: string
{
    case AddToCart = 'add_to_cart';
    case Login = 'login';
    case ReviewSubmit = 'review_submit';
    case SignUp = 'sign_up';
}
