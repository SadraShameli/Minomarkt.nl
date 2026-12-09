<?php

declare(strict_types=1);

namespace App\Helpers;

enum ToastType: string
{
    case Error = 'error';
    case Success = 'success';
    case Info = 'info';
}
