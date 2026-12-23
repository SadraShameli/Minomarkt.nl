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
    private function __construct(public array $stacks, private array $functions)
    {
    }

    /**
     * @param array<string, int> $stacks
     */
    public static function fromStacks(array $stacks): self
    {
        return new self($stacks, []);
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

    /**
     * @return array<string, ProfiledFunction>
     */
    public function functions(): array
    {
        if ($this->stacks === []) {
            return $this->functions;
        }

        $own = [];
        $total = [];
        foreach ($this->stacks as $stack => $micros) {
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

        return $functions;
    }

    public function totalOf(string $function): int
    {
        if ($this->stacks === []) {
            return $this->functions[$function]->totalMicros ?? 0;
        }

        return array_sum(array_filter(
            $this->stacks,
            static fn (string $stack): bool => in_array($function, explode(self::SEPARATOR, $stack), true),
            ARRAY_FILTER_USE_KEY,
        ));
    }
}
