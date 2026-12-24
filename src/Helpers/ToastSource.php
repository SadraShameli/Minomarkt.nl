<?php

declare(strict_types=1);

namespace App\Helpers;

enum ToastSource: string
{
    case Page = 'page';
    case Cart = 'cart';
    case Checkout = 'checkout';
}
