<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

use App\Helpers\HtmlText;
use Timber\Image;
use Timber\Timber;

final readonly class MenuCategory
{
    private const string SENTENCE_END = '/(?<=[.!?])\s+/u';

    /**
     * @param list<array{title: string, options: list<string>}> $facts
     * @param non-empty-list<MenuDish> $dishes
     */
    private function __construct(
        public string $anchor,
        public string $name,
        public string $url,
        public string $summary,
        public string $details,
        public array $facts,
        public ?Image $photo,
        public array $dishes,
        public MenuCategoryLayout $layout,
    ) {
    }

    /**
     * @param array<int, array<string, mixed>> $sections
     * @return list<self>
     */
    public static function listOf(array $sections, bool $showsPhotos): array
    {
        $categories = [];
        foreach ($sections as $section) {
            $anchor = (string) $section['anchor'];
            foreach ($section['subsections'] as $subsection) {
                $dishes = array_map(MenuDish::of(...), array_values($subsection['products']));
                if ($dishes === []) {
                    continue;
                }

                $categories[] = self::of($subsection, $anchor, $dishes, $showsPhotos);
                $anchor = '';
            }
        }

        return $categories;
    }

    /**
     * @param array<string, mixed> $subsection
     * @param non-empty-list<MenuDish> $dishes
     */
    private static function of(array $subsection, string $anchor, array $dishes, bool $showsPhotos): self
    {
        $slug = (string) $subsection['slug'];
        $sentences = preg_split(self::SENTENCE_END, (string) $subsection['description'], 2) ?: [''];
        $photoId = (int) $subsection['image'] ?: MenuCategoryPhoto::idFor($slug, $dishes);

        return new self(
            anchor: $anchor !== '' ? $anchor : MenuSectionLink::anchorFor($slug),
            name: HtmlText::plain((string) $subsection['name']),
            url: (string) $subsection['url'],
            summary: $sentences[0],
            details: $sentences[1] ?? '',
            facts: $subsection['meta_options'] ?? [],
            photo: $showsPhotos && $photoId > 0 ? Timber::get_image($photoId) : null,
            dishes: $dishes,
            layout: MenuCategoryLayout::for($dishes),
        );
    }
}
