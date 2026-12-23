<?php

declare(strict_types=1);

namespace App\Profiling;

enum ProfilerOperation: string
{
    case Start = 'start';

    case Stop = 'stop';

    case Delete = 'delete';
}
