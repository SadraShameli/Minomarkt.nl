<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Helpers\HtmlText;
use App\Listing\ListChoices;
use App\Product\ProductTaxonomy;
use App\Shop\ShopFacts;
use App\ThirdParty\ACF\Base\BaseMenu;
use Timber\MenuItem;

final readonly class CatalogueGroup
{
    private const string MAIN_MENU = 'desktop';

    /**
     * @param non-empty-array<string, string> $names
     */
    private function __construct(
        public string $title,
        public string $everything,
        public array $names,
    ) {
    }

    public static function around(CatalogueSelection $selection): ?self
    {
        return $selection->isFixed() ? null : array_find(self::all(), static fn (self $group): bool => $group->isWhole($selection)
            || (count($selection->categories) === 1 && isset($group->names[$selection->categories[0]])));
    }

    public static function chosen(CatalogueSelection $selection): ?self
    {
        return $selection->isFixed() ? null : array_find(self::all(), static fn (self $group): bool => $group->isWhole($selection));
    }

    /**
     * @return non-empty-list<string>
     */
    public function slugs(): array
    {
        return array_keys($this->names);
    }

    public function isWhole(CatalogueSelection $selection): bool
    {
        return count($selection->categories) === count($this->names) && array_diff($this->slugs(), $selection->categories) === [];
    }

    /**
     * @return list<self>
     */
    private static function all(): array
    {
        static $groups = null;
        if ($groups !== null) {
            return $groups;
        }

        $pizzas = CatalogueCategory::pizzaKinds();
        $found = count($pizzas) > 1 ? [new self(CatalogueCategory::pizzaName(), __('Alle pizza\'s', 'minomarkt'), $pizzas)] : [];
        foreach (self::links((BaseMenu::getMenus()[self::MAIN_MENU] ?? null)?->get_items() ?? []) as $item) {
            $names = self::names((string) $item->link());
            if (count($names) > 1 && !array_any($found, static fn (self $group): bool => array_diff_key($names, $group->names) === [] && count($names) === count($group->names))) {
                $found[] = new self(HtmlText::plain((string) $item->title()), __('Alles', 'minomarkt'), $names);
            }
        }

        return $groups = $found;
    }

    /**
     * @param iterable<mixed> $items
     * @return list<MenuItem>
     */
    private static function links(iterable $items): array
    {
        $links = [];
        foreach ($items as $item) {
            if ($item instanceof MenuItem) {
                $children = $item->children();
                $links = [...$links, $item, ...self::links(is_array($children) ? $children : [])];
            }
        }

        return $links;
    }

    /**
     * @return array<string, string>
     */
    private static function names(string $url): array
    {
        if (untrailingslashit(strtok($url, '?') ?: '') !== untrailingslashit(ShopFacts::shopUrl())) {
            return [];
        }

        $parameters = [];
        wp_parse_str((string) wp_parse_url($url, PHP_URL_QUERY), $parameters);
        $chosen = $parameters[CatalogueParameter::Category->value] ?? '';
        $names = [];
        foreach (is_string($chosen) ? ListChoices::split($chosen) : [] as $slug) {
            $term = get_term_by('slug', $slug, ProductTaxonomy::Category->value);
            if ($term instanceof \WP_Term && $term->count > 0) {
                $names[$slug] = HtmlText::plain($term->name);
            }
        }

        return $names;
    }
}
