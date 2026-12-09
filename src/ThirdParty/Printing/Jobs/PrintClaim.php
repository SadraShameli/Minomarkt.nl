<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

final readonly class PrintClaim
{
    public function __construct(public ?ClaimedReceipt $job)
    {
    }
}
