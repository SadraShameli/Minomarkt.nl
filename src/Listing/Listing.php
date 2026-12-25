<?php

declare(strict_types=1);

namespace App\Listing;

final readonly class Listing
{
    public function __construct(
        public string $url,
        public string $count,
        public bool $isFiltered,
        public ?ListSearch $search,
        public ?ListChoices $choices,
        public ?Pager $pager,
    ) {
    }

    public function clearLabel(): string
    {
        return $this->isOnlySearched() ? __('Wis zoekwoord', 'minomarkt') : __('Wis filters', 'minomarkt');
    }

    public function advice(): string
    {
        return match (true) {
            $this->isOnlySearched() => __('Probeer een ander woord.', 'minomarkt'),
            $this->isSearched() => __('Probeer een ander woord of wis de filters.', 'minomarkt'),
            default => __('Kies een ander filter.', 'minomarkt'),
        };
    }

    private function isOnlySearched(): bool
    {
        return $this->isSearched() && ($this->choices?->active() ?? '') === '';
    }

    private function isSearched(): bool
    {
        return $this->search !== null && $this->search->value !== '';
    }
}
