<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

final readonly class PrintJobReference
{
    public function __construct(public string $id)
    {
    }
}
