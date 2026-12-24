<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class AddressTotals
{
    private const int MICROS_PER_MS = 1000;

    private function __construct(
        public string $address,
        public int $requests,
        public float $medianMs,
        public float $slowestMs,
        public float $cpuMs,
        public float $queries,
        public float $databaseMs,
        public float $memoryMb,
    ) {
    }

    /**
     * @param non-empty-list<Profile> $profiles
     */
    public static function of(string $address, array $profiles): self
    {
        $durations = array_map(static fn (Profile $profile): int => $profile->durationMicros(), $profiles);

        return new self(
            $address,
            count($profiles),
            self::median($durations) / self::MICROS_PER_MS,
            max($durations) / self::MICROS_PER_MS,
            self::median(array_map(static fn (Profile $profile): int => $profile->cpuMicros, $profiles)) / self::MICROS_PER_MS,
            self::median(array_map(static fn (Profile $profile): int => $profile->queries, $profiles)),
            self::median(array_map(static fn (Profile $profile): int => $profile->databaseMicros(), $profiles)) / self::MICROS_PER_MS,
            self::median(array_map(static fn (Profile $profile): int => $profile->memoryBytes, $profiles)) / MB_IN_BYTES,
        );
    }

    /**
     * @param non-empty-list<int> $values
     */
    private static function median(array $values): float
    {
        sort($values);
        $middle = intdiv(count($values), 2);

        return count($values) % 2 === 1 ? (float) $values[$middle] : ($values[$middle - 1] + $values[$middle]) / 2;
    }
}
