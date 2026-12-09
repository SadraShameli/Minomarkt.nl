<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final readonly class OptionChoices
{
    /** @param list<OptionChoice> $choices */
    private function __construct(public array $choices)
    {
    }

    public static function fromStored(mixed $stored): self
    {
        if ($stored === null) {
            return new self([]);
        }
        if (!is_array($stored)) {
            throw new OptionInventoryRejected();
        }
        $choices = [];
        $seen = [];
        foreach ($stored as $raw) {
            if (!is_array($raw) || !is_string($raw['group'] ?? null) || !is_string($raw['slug'] ?? null)) {
                throw new OptionInventoryRejected();
            }
            $choice = new OptionChoice($raw['group'], $raw['slug']);
            if (isset($seen[$choice->identity()])) {
                throw new OptionInventoryRejected();
            }
            $seen[$choice->identity()] = true;
            $choices[] = $choice;
        }

        return new self($choices);
    }

    /** @return array<string, list<string>> */
    public function input(): array
    {
        $input = [];
        foreach ($this->choices as $choice) {
            $input[$choice->group][] = $choice->slug;
        }

        return $input;
    }

    public function sameAs(self $other): bool
    {
        $left = array_map(static fn (OptionChoice $choice): string => $choice->identity(), $this->choices);
        $right = array_map(static fn (OptionChoice $choice): string => $choice->identity(), $other->choices);
        sort($left, SORT_STRING);
        sort($right, SORT_STRING);

        return $left === $right;
    }
}
