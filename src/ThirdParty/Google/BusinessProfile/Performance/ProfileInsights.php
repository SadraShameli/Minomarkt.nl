<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Performance;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\Config\Section\GoogleBusinessProfileOptions;
use App\ThirdParty\Google\Http\GoogleRequestFailed;
use App\ThirdParty\Google\Http\GoogleTransport;
use App\ThirdParty\Google\OAuth\AccessTokenProvider;

final readonly class ProfileInsights
{
    private const int LOOKBACK_DAYS = 28;

    public function __construct(
        private GoogleBusinessProfileOptions $options,
        private GoogleTransport $transport,
        private AccessTokenProvider $tokens,
    ) {
    }

    public function latestWeek(\DateTimeImmutable $today): ?ProfileWeek
    {
        if (!$this->options->hasLocation()) {
            return null;
        }

        $store = Cache::for(CacheGroup::ProfileInsights, DAY_IN_SECONDS);
        $key = $this->options->locationId . '_' . $today->format('Y-m-d');
        $cached = $store->get($key);
        if ($cached instanceof ProfileWeek) {
            return $cached;
        }

        $week = $this->fetch($today->setTime(0, 0));
        $store->set($key, $week);

        return $week;
    }

    private function fetch(\DateTimeImmutable $today): ProfileWeek
    {
        $token = $this->tokens->token();
        $recent = $this->series($today->modify(sprintf('-%d days', self::LOOKBACK_DAYS)), $today->modify('-1 day'), $token);
        $latest = $recent->latestDate() ?? throw new ProfileWeekUnavailable();
        $start = $latest->modify('+1 day')->modify('last sunday')->modify('-6 days');
        if (!$recent->covers($start->modify('-7 days'), $start->modify('+6 days'))) {
            throw new ProfileWeekUnavailable();
        }
        $lastYearStart = ProfileWeek::lastYearStart($start);

        return new ProfileWeek($start, $recent, $this->series($lastYearStart, $lastYearStart->modify('+6 days'), $token));
    }

    private function series(\DateTimeImmutable $from, \DateTimeImmutable $to, #[\SensitiveParameter] string $token): DailyMetricSeries
    {
        $operation = PerformanceOperation::ReadDailyMetrics;
        $response = $this->transport->send($operation, $operation->url($this->options, $from, $to), accessToken: $token);

        return DailyMetricSeries::fromResponse($response->body)
            ?? throw new GoogleRequestFailed($operation, $response->status, invalidResponse: true);
    }
}
