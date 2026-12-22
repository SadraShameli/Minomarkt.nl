<?php

declare(strict_types=1);

namespace App\Helpers;

use Timber\Image;

final readonly class HeaderBarSection
{
    /**
     * @param list<HeaderBarLink> $links
     */
    public function __construct(
        public string $id,
        public string $title,
        public string $url,
        public string $overviewLabel,
        public HeaderBarLayout $layout,
        public array $links,
    ) {
    }

    /**
     * @return array<int, Image>
     */
    public function photos(): array
    {
        $photos = [];
        foreach ($this->links as $link) {
            if ($link->photo !== null) {
                $photos[$link->photo->ID] = $link->photo;
            }
        }

        return $photos;
    }
}
