<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

final class PrintJobConflict extends \RuntimeException
{
    public function __construct(?string $message = null)
    {
        parent::__construct($message ?? __('De printtaak is gewijzigd. Vernieuw de wachtrij.', 'minomarkt'));
    }
}
