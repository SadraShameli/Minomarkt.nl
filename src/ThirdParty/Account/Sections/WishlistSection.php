<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Customer\Customer;
use App\Helpers\DishTile;
use App\Helpers\PanelTone;
use App\Helpers\ProductCardContext;
use App\Listing\ListAddress;
use App\Listing\ListChoices;
use App\Listing\Listing;
use App\Listing\ListSearch;
use App\Listing\ListSlice;
use App\Listing\Pager;
use App\Listing\SearchWords;
use App\Product\ProductTaxonomy;
use App\Shop\ShopFacts;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\AccountListParameter;
use App\ThirdParty\Account\View\AccountPage;
use App\ThirdParty\Account\View\SectionDrawing;
use App\ThirdParty\Account\View\SectionHeading;
use App\ThirdParty\Account\View\WishlistView;

final class WishlistSection extends AbstractAccountSection
{
    public const SLUG = 'verlanglijst';

    private const PER_PAGE = 9;

    public function slug(): string
    {
        return self::SLUG;
    }

    public function label(): string
    {
        return __('Verlanglijst', 'minomarkt');
    }

    public function icon(): string
    {
        return 'line/heart';
    }

    public function priority(): int
    {
        return 50;
    }

    public function heading(): SectionHeading
    {
        return new SectionHeading(
            $this->label(),
            __('Bewaar je favoriete gerechten om ze later snel terug te vinden en te bestellen.', 'minomarkt'),
        );
    }

    public function tone(): PanelTone
    {
        return PanelTone::Warm;
    }

    public function drawing(): SectionDrawing
    {
        return SectionDrawing::Heart;
    }

    public function render(string $subpath): AccountPage
    {
        $all = $this->products();
        if ($all === []) {
            return $this->view('woocommerce/myaccount/wishlist.twig', ['view' => new WishlistView([], null, ShopFacts::shopUrl())]);
        }

        $search = AccountListParameter::Search->requested();
        $words = SearchWords::of($search);
        $found = array_values(array_filter($all, static fn (\WC_Product $product): bool => $words->isIn(html_entity_decode($product->get_name(), ENT_QUOTES | ENT_HTML5))));
        $labels = self::kinds($all);
        $requested = AccountListParameter::Choice->requested();
        $active = isset($labels[$requested]) ? $requested : '';
        $chosen = $active !== '' ? self::ofKind($found, $active) : $found;
        $slice = ListSlice::of($chosen, AccountListParameter::Page->requestedPage(), self::PER_PAGE);
        $address = new ListAddress(self::url(), AccountListParameter::Page->value, [
            AccountListParameter::Search->value => $search,
            AccountListParameter::Choice->value => $active,
        ]);

        return $this->view('woocommerce/myaccount/wishlist.twig', [
            'view' => new WishlistView(
                self::dishes($slice->items),
                new Listing(
                    url: $address->url,
                    count: sprintf(_n('%d gerecht', '%d gerechten', count($chosen), 'minomarkt'), count($chosen)),
                    isFiltered: $search !== '' || $active !== '',
                    search: new ListSearch(AccountListParameter::Search->value, $search, __('Zoek in je verlanglijst', 'minomarkt')),
                    choices: ListChoices::withAll(
                        __('Soort', 'minomarkt'),
                        AccountListParameter::Choice->value,
                        $address,
                        $labels,
                        $active,
                        array_map(strval(...), array_keys(self::kinds($found))),
                    ),
                    pager: Pager::of($slice->page, $slice->pages, $address),
                ),
                ShopFacts::shopUrl(),
            ),
        ]);
    }

    public static function url(): string
    {
        return trailingslashit((string) wc_get_page_permalink('myaccount')) . self::SLUG . '/';
    }

    /**
     * @return list<\WC_Product>
     */
    private function products(): array
    {
        $customer = Customer::current();
        $ids = $customer !== null ? $customer->wishlist()->productIds : [];

        $products = [];
        foreach ($ids as $id) {
            $product = wc_get_product($id);
            if ($product instanceof \WC_Product && $product->is_visible()) {
                $products[] = $product;
            }
        }

        return $products;
    }

    /**
     * @param list<\WC_Product> $products
     * @return list<DishTile>
     */
    private static function dishes(array $products): array
    {
        $posts = array_filter(
            array_map(static fn (\WC_Product $product): ?\WP_Post => get_post($product->get_id()), $products),
            static fn (?\WP_Post $post): bool => $post !== null,
        );

        return DishTile::listOf(array_map(ProductCardContext::build(...), array_values($posts)));
    }

    /**
     * @param list<\WC_Product> $products
     * @return array<array-key, string>
     */
    private static function kinds(array $products): array
    {
        if ($products === []) {
            return [];
        }

        $terms = get_terms([
            'taxonomy' => ProductTaxonomy::Category->value,
            'object_ids' => array_map(static fn (\WC_Product $product): int => $product->get_id(), $products),
        ]);

        $kinds = [];
        foreach (is_array($terms) ? $terms : [] as $term) {
            if ($term instanceof \WP_Term) {
                $kinds[$term->slug] = html_entity_decode($term->name, ENT_QUOTES | ENT_HTML5);
            }
        }

        return $kinds;
    }

    /**
     * @param list<\WC_Product> $products
     * @return list<\WC_Product>
     */
    private static function ofKind(array $products, string $kind): array
    {
        return array_values(array_filter(
            $products,
            static fn (\WC_Product $product): bool => has_term($kind, ProductTaxonomy::Category->value, $product->get_id()),
        ));
    }
}
