<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\Analytics\Payload;

use App\ThirdParty\Google\Payload\GooglePayload;

final readonly class BatchRunReportsRequest extends GooglePayload
{
    /**
     * @param list<RunReportRequest> $requests
     */
    public function __construct(private array $requests)
    {
    }

    public function jsonSerialize(): array
    {
        return ['requests' => $this->requests];
    }
}
