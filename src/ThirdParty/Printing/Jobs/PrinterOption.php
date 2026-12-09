<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

enum PrinterOption: string
{
    case Layout = 'mino_print_layout';
    case Automatic = 'mino_print_autoprint';
    case Station = 'mino_print_station';
}
