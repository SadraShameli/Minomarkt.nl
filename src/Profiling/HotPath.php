<?php

declare(strict_types=1);

namespace App\Profiling;

final class HotPath
{
    private const float SMALLEST_SHARE = 0.1;

    /**
     * @param array<string, int> $stacks
     *
     * @return list<HotPathStep>
     */
    public static function of(array $stacks): array
    {
        $total = array_sum($stacks);
        $steps = [];
        for ($depth = 0; $total > 0; $depth++) {
            $weights = [];
            $groups = [];
            foreach ($stacks as $stack => $micros) {
                $frames = explode(ProfileMeasurement::SEPARATOR, (string) $stack, $depth + 2);
                $frame = $frames[$depth] ?? null;
                if ($frame !== null) {
                    $weights[$frame] = ($weights[$frame] ?? 0) + $micros;
                    $groups[$frame][$stack] = $micros;
                }
            }
            arsort($weights);
            $name = array_key_first($weights);
            if ($name === null || $weights[$name] / $total < self::SMALLEST_SHARE) {
                break;
            }
            if (!FunctionName::isPlumbing((string) $name)) {
                $steps[] = new HotPathStep((string) $name, $weights[$name] / $total);
            }
            $stacks = $groups[$name];
        }

        return $steps;
    }
}
