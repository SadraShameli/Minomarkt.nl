<?php

declare(strict_types=1);

namespace App\Analytics;

final readonly class SourceFailure
{
    public function __construct(public string $title, public string $reason)
    {
    }
}
