<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

final readonly class PrintAcknowledgement
{
    public function __construct(public bool $ok = true)
    {
    }
}
