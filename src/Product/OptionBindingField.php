<?php

declare(strict_types=1);

namespace App\Product;

enum OptionBindingField: string
{
    case Group = 'group';
    case Overrides = 'overrides';
    case Slug = 'option_slug';
    case StockQuantity = 'stock_quantity';
}
