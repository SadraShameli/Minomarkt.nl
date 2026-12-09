<?php

declare(strict_types=1);

namespace App\Product;

enum StockStatus: string
{
    case InStock = 'in-stock';
    case LowStock = 'low-stock';
    case OutOfStock = 'out-of-stock';
}
