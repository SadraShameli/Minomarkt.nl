<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing;

enum PrintHook: string
{
    case Requested = 'mino_print_requested';
}
