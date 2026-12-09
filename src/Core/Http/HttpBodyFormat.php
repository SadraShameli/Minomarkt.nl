<?php

declare(strict_types=1);

namespace App\Core\Http;

enum HttpBodyFormat: string
{
    case Json = 'application/json';

    case Form = 'application/x-www-form-urlencoded';
}
