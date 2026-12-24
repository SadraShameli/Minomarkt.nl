<?php

declare(strict_types=1);

namespace App\Metrics;

enum RequestCounter: string
{
    case Count = 'count';

    case Seconds = 'seconds';

    case Errors = 'errors';
}
