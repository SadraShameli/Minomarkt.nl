<?php

declare(strict_types=1);

namespace App\Pages;

enum CateringStartType: string
{
    case Date = 'date';
    case Number = 'number';
    case Select = 'select';
}
