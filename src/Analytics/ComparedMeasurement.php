<?php

declare(strict_types=1);

namespace App\Analytics;

final readonly class ComparedMeasurement
{
    public function __construct(public PeriodComparison $comparison, public ?Measurement $measurement)
    {
    }
}
