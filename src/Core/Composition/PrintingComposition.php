<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\Core\Vite;
use App\ThirdParty\Printing\Jobs\PrintDispatcher;
use App\ThirdParty\Printing\Jobs\PrintJobStore;
use App\ThirdParty\Printing\Jobs\PrintStationStore;
use App\ThirdParty\Printing\ReceiptRenderer;

final readonly class PrintingComposition
{
    public PrintDispatcher $dispatcher;

    public function __construct(public Vite $vite)
    {
        $this->dispatcher = new PrintDispatcher(new PrintJobStore(), new PrintStationStore(), new ReceiptRenderer($vite));
    }
}
