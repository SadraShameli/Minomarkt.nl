<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class ProfileReport
{
    /**
     * @param list<Profile> $profiles
     */
    private function __construct(private array $profiles)
    {
    }

    /**
     * @param iterable<Profile> $profiles
     */
    public static function of(iterable $profiles, string $address = ''): self
    {
        $selected = [];
        foreach ($profiles as $profile) {
            if ($address === '' || str_contains($profile->address, $address)) {
                $selected[] = $profile;
            }
        }

        return new self($selected);
    }

    public function count(): int
    {
        return count($this->profiles);
    }

    public function countsCalls(): bool
    {
        return array_any($this->profiles, static fn (Profile $profile): bool => $profile->engine->countsCalls());
    }

    /**
     * @return array<string, AddressTotals>
     */
    public function addresses(): array
    {
        $groups = [];
        foreach ($this->profiles as $profile) {
            $groups[$profile->address][] = $profile;
        }

        $addresses = [];
        foreach ($groups as $address => $profiles) {
            $addresses[$address] = AddressTotals::of($address, $profiles);
        }
        uasort($addresses, static fn (AddressTotals $a, AddressTotals $b): int => $b->medianMs <=> $a->medianMs);

        return $addresses;
    }

    /**
     * @return array<string, FunctionTotals>
     */
    public function functions(FunctionOrder $order): array
    {
        $own = [];
        $total = [];
        $calls = [];
        foreach ($this->profiles as $profile) {
            foreach ($profile->measurement->functions() as $name => $function) {
                $own[$name] = ($own[$name] ?? 0) + $function->ownMicros;
                $total[$name] = ($total[$name] ?? 0) + $function->totalMicros;
                if ($function->calls !== null) {
                    $calls[$name] = ($calls[$name] ?? 0) + $function->calls;
                }
            }
        }

        $requests = max(1, $this->count());
        $functions = [];
        foreach ($total as $name => $micros) {
            if ($order === FunctionOrder::Total && FunctionName::isPlumbing((string) $name)) {
                continue;
            }
            $functions[$name] = new FunctionTotals((string) $name, $own[$name] / $requests / 1000, $micros / $requests / 1000, isset($calls[$name]) ? $calls[$name] / $requests : null);
        }
        uasort($functions, static fn (FunctionTotals $a, FunctionTotals $b): int => $order->value($b) <=> $order->value($a));

        return $functions;
    }

    /**
     * @return array<string, int>
     */
    public function stacks(): array
    {
        $stacks = [];
        foreach ($this->profiles as $profile) {
            foreach ($profile->measurement->stacks as $stack => $micros) {
                $stacks[$stack] = ($stacks[$stack] ?? 0) + $micros;
            }
        }

        return $stacks;
    }
}
