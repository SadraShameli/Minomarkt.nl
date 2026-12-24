<?php

declare(strict_types=1);

namespace App\Metrics;

use App\Cli\Schedule\ScheduleState;
use App\Order\OrderQuery;
use App\ThirdParty\Printing\Jobs\PrintJobStore;

final readonly class MetricsPage
{
    public function __construct(
        private MetricsCounters $counters,
        private PrintJobStore $prints = new PrintJobStore(),
        private ScheduleState $schedule = new ScheduleState(),
    ) {
    }

    public function render(): string
    {
        $lines = ['# TYPE mino_request_duration_seconds histogram'];
        $errors = ['# TYPE mino_request_errors_total counter'];
        foreach ($this->counters->all() as $address => $counted) {
            $values = $this->counters->isAnnounced($address) ? $counted : [];
            $label = sprintf('address="%s"', addcslashes($address, "\\\"\n"));
            $count = $values[RequestCounter::Count->value] ?? 0.0;
            foreach (MetricsCounters::BUCKETS as $bucket) {
                $lines[] = sprintf('mino_request_duration_seconds_bucket{%s,le="%s"} %d', $label, $bucket, $values[(string) $bucket] ?? 0);
            }
            $lines[] = sprintf('mino_request_duration_seconds_bucket{%s,le="+Inf"} %d', $label, $count);
            $lines[] = sprintf('mino_request_duration_seconds_sum{%s} %F', $label, $values[RequestCounter::Seconds->value] ?? 0);
            $lines[] = sprintf('mino_request_duration_seconds_count{%s} %d', $label, $count);
            $errors[] = sprintf('mino_request_errors_total{%s} %d', $label, $values[RequestCounter::Errors->value] ?? 0);
        }

        return implode("\n", [
            ...$lines,
            ...$errors,
            '# TYPE mino_print_jobs_waiting gauge',
            sprintf('mino_print_jobs_waiting %d', count(OrderQuery::openAmong($this->prints->waitingOrderIds()))),
            '# TYPE mino_schedule_jobs_failed gauge',
            sprintf('mino_schedule_jobs_failed %d', $this->schedule->failures()),
            '',
        ]);
    }
}
