<?php

declare(strict_types=1);

namespace App\Development;

enum DevelopmentNetworkCommand: string
{
    case Ensure = 'ensure';
    case Configure = 'configure';
}
