<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final class OptionPriceUnavailable extends \RuntimeException
{
    public function __construct()
    {
        parent::__construct(__('De productprijs kon niet worden berekend. Controleer je winkelmandje en probeer opnieuw.', 'minomarkt'));
    }
}
