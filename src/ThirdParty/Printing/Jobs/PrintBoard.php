<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

final readonly class PrintBoard
{
    /**
     * @param list<PrintJobView> $jobs
     * @param list<PrintStation> $stations
     */
    public function __construct(public int $now, public array $jobs, public array $stations, public PrinterSettings $settings)
    {
    }
}
