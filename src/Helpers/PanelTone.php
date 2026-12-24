<?php

declare(strict_types=1);

namespace App\Helpers;

enum PanelTone: string
{
    case Dark = 'dark';
    case Light = 'light';
    case Sand = 'sand';
    case Terra = 'terra';
    case Warm = 'warm';
    case White = 'white';
}
