<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final class OptionInventoryStorageUnavailable extends \RuntimeException
{
    public function __construct()
    {
        parent::__construct(__('De voorraad van je productopties kon niet worden verwerkt. Probeer het later opnieuw.', 'minomarkt'));
    }
}
