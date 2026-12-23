<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class ProfileMeasurement
{
    public const string SEPARATOR = ';';

    /**
     * @param array<string, int>              $stacks
     * @param array<string, ProfiledFunction> $functions
     */
    private function __construct(public array $stacks, public array $functions)
    {
    }

    /**
     * @param array<string, int> $stacks
     */
    public static function fromStacks(array $stacks): self
    {
        $own = [];
        $total = [];
        foreach ($stacks as $stack => $micros) {
            $frames = explode(self::SEPARATOR, (string) $stack);
            $last = $frames[count($frames) - 1];
            $own[$last] = ($own[$last] ?? 0) + $micros;
            foreach (array_unique($frames) as $frame) {
                $total[$frame] = ($total[$frame] ?? 0) + $micros;
            }
        }

        $functions = [];
        foreach ($total as $name => $micros) {
            $functions[$name] = new ProfiledFunction($own[$name] ?? 0, $micros, null);
        }

        return new self($stacks, $functions);
    }

    /**
     * @param array<string, ProfiledFunction> $functions
     */
    public static function fromFunctions(array $functions): self
    {
        return new self([], $functions);
    }

    /**
     * @param array<mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $stacks = $data['stacks'] ?? null;
        if (is_array($stacks) && $stacks !== []) {
            return self::fromStacks(array_map(intval(...), $stacks));
        }

        $functions = [];
        foreach (is_array($data['functions'] ?? null) ? $data['functions'] : [] as $name => $values) {
            if (is_array($values)) {
                $functions[(string) $name] = ProfiledFunction::fromArray($values);
            }
        }

        return self::fromFunctions($functions);
    }

    /**
     * @return array{stacks: array<string, int>}|array{functions: array<string, ProfiledFunction>}
     */
    public function toArray(): array
    {
        return $this->stacks !== [] ? ['stacks' => $this->stacks] : ['functions' => $this->functions];
    }

    public function totalOf(string $function): int
    {
        return $this->functions[$function]->totalMicros ?? 0;
    }
}
