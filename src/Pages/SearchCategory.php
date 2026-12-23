<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\HtmlText;
use App\Homepage\DishCategory;
use App\Product\ProductTaxonomy;
use App\Shop\ShopFacts;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;
use App\ThirdParty\Facet\FacetUrlVar;
use Timber\Image;
use Timber\Timber;

final readonly class SearchCategory
{
    private const string DRINKS = 'drinken';

    private const string SEPARATOR = ',';

    private function __construct(
        public string $title,
        public string $url,
        public string $count,
        public ?Image $photo,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function all(): array
    {
        $dishes = self::dishesPerTerm();
        $pizzas = DishCategory::Pizza->termSlugs();
        $categories = [self::pizzas($pizzas, array_intersect_key($dishes, array_flip($pizzas)))];
        foreach (self::terms() as $term) {
            if (!in_array($term->slug, $pizzas, true)) {
                $categories[] = self::ofTerm($term, $dishes[$term->slug] ?? []);
            }
        }
        $categories[] = self::packages();

        return array_values(array_filter($categories));
    }

    /**
     * @param list<string> $slugs
     * @param array<string, array<int, \WC_Product>> $dishes
     */
    private static function pizzas(array $slugs, array $dishes): ?self
    {
        $all = array_replace([], ...array_values($dishes));

        return $all === [] ? null : new self(
            __('Pizza\'s', 'minomarkt'),
            add_query_arg(FacetUrlVar::for((string) ProductTaxonomy::Category->facetName()), implode(self::SEPARATOR, $slugs), ShopFacts::shopUrl()),
            self::dishCount(count($all)),
            self::photo($all),
        );
    }

    /**
     * @param array<int, \WC_Product> $dishes
     */
    private static function ofTerm(\WP_Term $term, array $dishes): ?self
    {
        $url = get_term_link($term);
        if ($dishes === [] || !is_string($url)) {
            return null;
        }

        return new self(
            HtmlText::plain($term->name),
            $url,
            $term->slug === self::DRINKS
                ? sprintf(_n('%d drank', '%d dranken', count($dishes), 'minomarkt'), count($dishes))
                : self::dishCount(count($dishes)),
            self::photo($dishes),
        );
    }

    private static function packages(): ?self
    {
        $packages = Bundle::published();
        $imageId = array_find($packages, static fn (Bundle $bundle): bool => (int) $bundle->imageId > 0)?->imageId;

        return $packages === [] ? null : new self(
            __('Pakketten', 'minomarkt'),
            BundleHub::url(),
            sprintf(_n('%d pakket', '%d pakketten', count($packages), 'minomarkt'), count($packages)),
            $imageId !== null ? Timber::get_image($imageId) : null,
        );
    }

    private static function dishCount(int $count): string
    {
        return sprintf(_n('%d gerecht', '%d gerechten', $count, 'minomarkt'), $count);
    }

    /**
     * @param array<int, \WC_Product> $dishes
     */
    private static function photo(array $dishes): ?Image
    {
        $dish = array_find($dishes, static fn (\WC_Product $dish): bool => (int) $dish->get_image_id() > 0);

        return $dish !== null ? Timber::get_image((int) $dish->get_image_id()) : null;
    }

    /**
     * @return list<\WP_Term>
     */
    private static function terms(): array
    {
        $terms = get_terms(['taxonomy' => ProductTaxonomy::Category->value, 'hide_empty' => true, 'orderby' => 'menu_order']);

        return is_array($terms) ? array_values(array_filter($terms, static fn (mixed $term): bool => $term instanceof \WP_Term)) : [];
    }

    /**
     * @return array<string, array<int, \WC_Product>>
     */
    private static function dishesPerTerm(): array
    {
        $products = wc_get_products(['limit' => -1, 'order' => 'ASC', 'orderby' => 'menu_order', 'status' => 'publish', 'visibility' => 'catalog']);
        $dishes = [];
        foreach (is_array($products) ? $products : [] as $product) {
            $terms = get_the_terms($product->get_id(), ProductTaxonomy::Category->value);
            foreach (is_array($terms) ? $terms : [] as $term) {
                $dishes[$term->slug][$product->get_id()] = $product;
            }
        }

        return $dishes;
    }
}
