<?php

declare(strict_types=1);

namespace App\Analytics;

final readonly class PeriodComparison
{
    public function __construct(public string $label, public ReportPeriod $period)
    {
    }
}
