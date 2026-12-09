<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

final class PrintStorageUnavailable extends \RuntimeException
{
    public function __construct()
    {
        parent::__construct(__('De opslag voor printtaken is niet beschikbaar.', 'minomarkt'));
    }
}
