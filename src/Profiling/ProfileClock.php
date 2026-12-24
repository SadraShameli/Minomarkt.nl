<?php

declare(strict_types=1);

namespace App\Profiling;

enum ProfileClock: string
{
    case Wall = 'wall';

    case Cpu = 'cpu';
}
