<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

use App\Helpers\HtmlText;
use App\Listing\ListRow;
use App\Product\CategoryKind;
use App\Product\DishCategories;

final readonly class MenuCategory
{
    private const string SENTENCE_END = '/(?<=[.!?])\s+/u';

    /**
     * @param list<MenuFact> $facts
     * @param non-empty-list<MenuDish> $dishes
     */
    private function __construct(
        public string $anchor,
        public string $name,
        public string $url,
        public string $summary,
        public string $details,
        public array $facts,
        public array $dishes,
        public MenuCategoryLayout $layout,
        public bool $isDrinks,
    ) {
    }

    /**
     * @param array<int, array<string, mixed>> $sections
     * @return list<self>
     */
    public static function listOf(array $sections): array
    {
        $categories = [];
        foreach ($sections as $section) {
            $anchor = (string) $section['anchor'];
            foreach ($section['subsections'] as $subsection) {
                $dishes = array_map(MenuDish::of(...), array_values($subsection['products']));
                if ($dishes === []) {
                    continue;
                }

                $categories[] = self::of($subsection, $anchor, $dishes);
                $anchor = '';
            }
        }

        return $categories;
    }

    public function row(): ListRow
    {
        return new ListRow($this->anchor, $this->name, '#' . $this->anchor, false, count($this->dishes));
    }

    /**
     * @return list<MenuExtra>
     */
    public function extrasOf(MenuDish $dish): array
    {
        return array_values(array_filter(
            $dish->extras,
            fn (MenuExtra $extra): bool => !array_any($this->facts, static fn (MenuFact $fact): bool => $fact->names($extra)),
        ));
    }

    /**
     * @param array<string, mixed> $subsection
     * @param non-empty-list<MenuDish> $dishes
     */
    private static function of(array $subsection, string $anchor, array $dishes): self
    {
        $slug = (string) $subsection['slug'];
        $sentences = preg_split(self::SENTENCE_END, (string) $subsection['description'], 2) ?: [''];

        return new self(
            anchor: $anchor !== '' ? $anchor : MenuSectionLink::anchorFor($slug),
            name: HtmlText::plain((string) $subsection['name']),
            url: (string) $subsection['url'],
            summary: $sentences[0],
            details: $sentences[1] ?? '',
            facts: array_map(static fn (array $group): MenuFact => MenuFact::of($group, $dishes), array_values($subsection['meta_options'] ?? [])),
            dishes: $dishes,
            layout: MenuCategoryLayout::for($dishes),
            isDrinks: DishCategories::kindOf($slug) === CategoryKind::Drinks,
        );
    }
}
