<?php

declare(strict_types=1);

namespace App\Profiling;

final class SpeedscopeFile
{
    private const string SCHEMA = 'https://www.speedscope.app/file-format-schema.json';

    /**
     * @param array<string, array<string, int>> $stacksByAddress
     */
    public static function encode(array $stacksByAddress): string
    {
        $indexes = [];
        $profiles = [];
        foreach ($stacksByAddress as $address => $stacks) {
            $samples = [];
            foreach (array_keys($stacks) as $stack) {
                $samples[] = array_map(
                    static function (string $frame) use (&$indexes): int {
                        return $indexes[$frame] ??= count($indexes);
                    },
                    explode(ProfileMeasurement::SEPARATOR, (string) $stack),
                );
            }
            $profiles[] = [
                'type' => 'sampled',
                'name' => $address,
                'unit' => 'microseconds',
                'startValue' => 0,
                'endValue' => array_sum($stacks),
                'samples' => $samples,
                'weights' => array_values($stacks),
            ];
        }

        return json_encode([
            '$schema' => self::SCHEMA,
            'shared' => ['frames' => array_map(static fn (int|string $name): array => ['name' => (string) $name], array_keys($indexes))],
            'profiles' => $profiles,
        ], JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
    }
}
