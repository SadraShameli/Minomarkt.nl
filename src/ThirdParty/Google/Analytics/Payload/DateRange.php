<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\Analytics\Payload;

use App\Analytics\ReportPeriod;
use App\ThirdParty\Google\Payload\GooglePayload;

final readonly class DateRange extends GooglePayload
{
    public function __construct(private ReportPeriod $period)
    {
    }

    public function jsonSerialize(): array
    {
        return ['startDate' => $this->period->startDate(), 'endDate' => $this->period->endDate()];
    }
}
