<?php

declare(strict_types=1);

namespace App\Metrics;

final class MetricsCounters
{
    public const array BUCKETS = [0.1, 0.25, 0.5, 1.0, 2.0, 5.0, 10.0];

    private const string KEY = 'mino-metrics:requests';

    private const string ANNOUNCED = 'mino-metrics:announced';

    private const string HOST_VARIABLE = 'WP_REDIS_HOST';

    private const float TIMEOUT_SECONDS = 0.2;

    private const string SEPARATOR = '|';

    private ?\Redis $redis = null;

    public function record(string $address, float $seconds, int $status): void
    {
        $pipeline = $this->redis()->pipeline();
        foreach (self::BUCKETS as $bucket) {
            if ($seconds <= $bucket) {
                $pipeline->hIncrBy(self::KEY, $address . self::SEPARATOR . $bucket, 1);
            }
        }
        $pipeline->hIncrBy(self::KEY, $address . self::SEPARATOR . RequestCounter::Count->value, 1);
        $pipeline->hIncrByFloat(self::KEY, $address . self::SEPARATOR . RequestCounter::Seconds->value, round($seconds, 6));
        if ($status >= 500) {
            $pipeline->hIncrBy(self::KEY, $address . self::SEPARATOR . RequestCounter::Errors->value, 1);
        }
        $pipeline->exec();
    }

    /**
     * @return array<string, array<string, float>>
     */
    public function all(): array
    {
        $addresses = [];
        foreach ($this->redis()->hGetAll(self::KEY) as $field => $value) {
            $position = strrpos((string) $field, self::SEPARATOR);
            if ($position !== false) {
                $addresses[substr((string) $field, 0, $position)][substr((string) $field, $position + 1)] = (float) $value;
            }
        }
        ksort($addresses);

        return $addresses;
    }

    public function isAnnounced(string $address): bool
    {
        return $this->redis()->sAdd(self::ANNOUNCED, $address) !== 1;
    }

    private function redis(): \Redis
    {
        if ($this->redis === null) {
            $this->redis = new \Redis();
            $this->redis->pconnect((string) getenv(self::HOST_VARIABLE), 6379, self::TIMEOUT_SECONDS, self::KEY, 0, self::TIMEOUT_SECONDS);
        }

        return $this->redis;
    }
}
