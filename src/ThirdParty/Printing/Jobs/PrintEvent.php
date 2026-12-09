<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

final readonly class PrintEvent
{
    public function __construct(public int $at, public PrintJobStatus $state, public int $attempt, public string $message)
    {
    }
}
