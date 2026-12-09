<?php

declare(strict_types=1);

namespace App\Admin\Screen;

enum StockFilter: string
{
    case Unavailable = 'off';

    case Search = 'q';

    case Catalog = 'find';

    case Detail = 'item';
}
