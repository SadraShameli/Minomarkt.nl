<?php

declare(strict_types=1);

namespace App\Product;

enum SortDirection: string
{
    case Ascending = 'ASC';
    case Descending = 'DESC';
}
