<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

final readonly class PrintPairing
{
    public function __construct(public PrintStation $station, #[\SensitiveParameter] public string $key)
    {
    }
}
