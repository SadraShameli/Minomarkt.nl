<?php

declare(strict_types=1);

namespace App\Analytics;

final readonly class ReportPeriod
{
    private const string DATE_FORMAT = 'Y-m-d';

    private function __construct(
        public PeriodGrain $grain,
        public \DateTimeImmutable $start,
        public \DateTimeImmutable $end,
    ) {
    }

    public static function day(\DateTimeImmutable $day): self
    {
        $day = $day->setTime(0, 0);

        return new self(PeriodGrain::Day, $day, $day);
    }

    public static function week(\DateTimeImmutable $monday): self
    {
        $monday = $monday->setTime(0, 0);

        return new self(PeriodGrain::Week, $monday, $monday->modify('+6 days'));
    }

    public static function month(\DateTimeImmutable $day): self
    {
        $first = $day->setTime(0, 0)->modify('first day of this month');

        return new self(PeriodGrain::Month, $first, $first->modify('last day of this month'));
    }

    public function endExclusive(): \DateTimeImmutable
    {
        return $this->end->modify('+1 day');
    }

    public function endsBy(\DateTimeImmutable $day): bool
    {
        return $this->end->format(self::DATE_FORMAT) <= $day->format(self::DATE_FORMAT);
    }

    public function startDate(): string
    {
        return $this->start->format(self::DATE_FORMAT);
    }

    public function endDate(): string
    {
        return $this->end->format(self::DATE_FORMAT);
    }
}
