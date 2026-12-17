<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Performance;

use App\Core\Config\Section\GoogleBusinessProfileOptions;
use App\Core\Http\HttpBodyFormat;
use App\ThirdParty\Google\Http\GoogleOperation as GoogleOperationContract;

enum PerformanceOperation: string implements GoogleOperationContract
{
    case ReadDailyMetrics = 'profielcijfers lezen';

    public function label(): string
    {
        return $this->value;
    }

    public function method(): string
    {
        return 'GET';
    }

    public function url(GoogleBusinessProfileOptions $options, \DateTimeImmutable $from, \DateTimeImmutable $to): string
    {
        $metrics = array_map(static fn (DailyMetric $metric): string => 'dailyMetrics=' . $metric->value, DailyMetric::cases());
        $range = http_build_query([
            'dailyRange.startDate.year' => (int) $from->format('Y'),
            'dailyRange.startDate.month' => (int) $from->format('n'),
            'dailyRange.startDate.day' => (int) $from->format('j'),
            'dailyRange.endDate.year' => (int) $to->format('Y'),
            'dailyRange.endDate.month' => (int) $to->format('n'),
            'dailyRange.endDate.day' => (int) $to->format('j'),
        ]);

        return 'https://businessprofileperformance.googleapis.com/v1/' . $options->locationName() . ':fetchMultiDailyMetricsTimeSeries?' . implode('&', $metrics) . '&' . $range;
    }

    public function bodyFormat(): HttpBodyFormat
    {
        return HttpBodyFormat::Json;
    }
}
