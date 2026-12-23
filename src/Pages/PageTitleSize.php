<?php

declare(strict_types=1);

namespace App\Pages;

enum PageTitleSize: string
{
    case Normal = 'normal';
    case Long = 'long';
    case Longest = 'longest';
}
