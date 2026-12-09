<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

enum CatalogPriceIssue: string
{
    case InvalidAmount = 'de productprijs is ongeldig';
    case UnsupportedSelections = 'verplichte voorwaardelijke of meervoudige keuzes worden niet ondersteund';
    case UnavailableSelections = 'een verplichte keuze is niet beschikbaar';
    case TooManySelections = 'het aantal verplichte prijscombinaties is te groot';
}
