<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\SearchConsole;

enum SearchDimension: string
{
    case Date = 'date';

    case Query = 'query';
}
