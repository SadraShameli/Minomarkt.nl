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
}
