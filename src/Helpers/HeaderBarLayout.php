<?php

declare(strict_types=1);

namespace App\Helpers;

enum HeaderBarLayout: string
{
    case Dishes = 'dishes';
    case Bundles = 'bundles';
    case Menu = 'menu';
    case Shop = 'shop';
}
