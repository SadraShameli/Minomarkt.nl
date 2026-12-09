<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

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
        $imageId = null;
        foreach (is_array($section['subsections'] ?? null) ? $section['subsections'] : [] as $subsection) {
            $products = is_array($subsection) && is_array($subsection['products'] ?? null) ? $subsection['products'] : [];
            $productCount += count($products);
            foreach ($products as $product) {
                $image = is_array($product) ? (int) ($product['image'] ?? 0) : 0;
                if ($imageId === null && $image > 0) {
                    $imageId = $image;
                }
            }
        }

        if ($productCount === 0) {
            return null;
        }

        return new self(
            name: (string) ($section['name'] ?? ''),
            anchor: (string) ($section['anchor'] ?? ''),
            productCount: $productCount,
            imageId: $imageId,
        );
    }
}
