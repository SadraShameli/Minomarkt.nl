<?php

declare(strict_types=1);

namespace App\Missing;

use App\Helpers\HeaderBarLink;

final readonly class MissingCategories
{
    /**
     * @param non-empty-list<HeaderBarLink> $links
     */
    public function __construct(
        public string $title,
        public string $url,
        public string $overviewLabel,
        public array $links,
    ) {
    }
}
