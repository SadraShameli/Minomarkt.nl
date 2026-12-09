<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final class OptionInventoryBusy extends \RuntimeException
{
    public function __construct()
    {
        parent::__construct(__('De productopties worden op dit moment bijgewerkt. Probeer het over een paar seconden opnieuw.', 'minomarkt'));
    }
}
