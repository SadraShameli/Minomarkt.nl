<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

use App\Search\DishWords;

final readonly class MenuSectionLink
{
    private const string ANCHOR_PREFIX = 'menu-';

    public function __construct(
        public string $name,
        public string $anchor,
        public int $productCount,
        public ?int $imageId,
    ) {
    }

    public static function anchorFor(string $slug): string
    {
        return self::ANCHOR_PREFIX . $slug;
    }

    /**
     * @param array<string, mixed> $section
     */
    public static function fromSection(array $section): ?self
    {
        $productCount = 0;
        $firstImageId = null;
        $namedImageId = null;
        $name = (string) ($section['name'] ?? '');
        foreach (is_array($section['subsections'] ?? null) ? $section['subsections'] : [] as $subsection) {
            $products = is_array($subsection) && is_array($subsection['products'] ?? null) ? $subsection['products'] : [];
            $productCount += count($products);
            foreach ($products as $product) {
                $image = is_array($product) ? (int) ($product['image'] ?? 0) : 0;
                if ($image === 0) {
                    continue;
                }

                $firstImageId ??= $image;
                if ($namedImageId === null && DishWords::shareMeat($name, (string) ($product['title'] ?? ''))) {
                    $namedImageId = $image;
                }
            }
        }

        if ($productCount === 0) {
            return null;
        }

        return new self(
            name: $name,
            anchor: (string) ($section['anchor'] ?? ''),
            productCount: $productCount,
            imageId: $namedImageId ?? $firstImageId,
        );
    }
}
