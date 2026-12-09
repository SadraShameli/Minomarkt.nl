<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

final readonly class SignupBatchResult
{
    /**
     * @param array<int, SignupStatus> $statuses
     * @param list<int> $failedEntryIds
     */
    public function __construct(public array $statuses, public array $failedEntryIds)
    {
    }
}
