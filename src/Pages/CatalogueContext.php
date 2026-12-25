<?php

declare(strict_types=1);

namespace App\Pages;

use App\Catalogue\Catalogue;
use App\Catalogue\CatalogueBag;
use App\Catalogue\CatalogueBar;
use App\Catalogue\CatalogueDish;
use App\Catalogue\CatalogueFilter;
use App\Catalogue\CatalogueGroup;
use App\Catalogue\CatalogueParameter;
use App\Catalogue\CatalogueRows;
use App\Catalogue\CatalogueSelection;
use App\Catalogue\DishInCart;
use App\Core\Cache\EdgeCacheTag;
use App\Core\WooContext;
use App\Helpers\BundleCard;
use App\Helpers\BundleCardTone;
use App\Helpers\DishTile;
use App\Helpers\HtmlText;
use App\Helpers\OpeningStatus;
use App\Helpers\PostImage;
use App\Helpers\ProductArchiveContext;
use App\Helpers\ProductCardContext;
use App\Homepage\Favourites;
use App\Listing\ListAddress;
use App\Listing\ListChoices;
use App\Listing\Listing;
use App\Listing\ListSearch;
use App\Listing\Pager;
use App\Listing\RowLimit;
use App\Product\ProductTaxonomy;
use App\Schema\PageTrail;
use App\Shop\ShopFacts;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;
use Timber\Image;

final class CatalogueContext
{
    /**
     * @return array<string, mixed>
     */
    public static function build(PageBlocks $blocks): array
    {
        EdgeCacheTag::ProductCatalogue->tag();
        EdgeCacheTag::Bundles->tag();
        $catalogue = Catalogue::requested();
        $cartHash = WooContext::cart()?->get_cart_hash() ?? '';
        if (!$catalogue->isAnswered || $cartHash !== '') {
            nocache_headers();
            do_action('litespeed_control_set_nocache', $cartHash !== '' ? 'mino cart in page' : 'mino search unavailable');
        }

        $hero = $blocks->first('hero-header-compact');
        $overview = $blocks->first('product-overview');
        $packages = $blocks->first('bundle');
        $facts = $blocks->first('split-icon');
        $title = self::title($catalogue->selection, $hero);
        $bar = CatalogueBar::of($catalogue->selection);
        $dishes = DishTile::listOf(array_map(static fn (CatalogueDish $dish): array => ProductCardContext::build($dish->post), $catalogue->shown->items));

        return [
            'cartHash' => $cartHash,
            'opening' => [
                'trail' => self::trail($catalogue->selection),
                'title' => $title,
                'intro' => ProductArchiveContext::intro(),
                'status' => OpeningStatus::build()?->withOrderHint(),
                'bag' => CatalogueBag::dishesOf($catalogue->selection),
            ],
            'kinds' => self::kinds($catalogue->selection),
            'chosen' => CatalogueRows::removable($catalogue->selection),
            'filters' => CatalogueFilter::listOf($catalogue),
            'clear' => self::clear($catalogue->selection),
            'filterUrl' => $catalogue->selection->isFixed() ? $catalogue->selection->address()->url : ShopFacts::shopUrl(),
            'filterFields' => self::filterFields($catalogue->selection),
            'list' => self::list($catalogue),
            'bar' => $bar,
            'searchFields' => self::searchFields($bar->address),
            'everythingUrl' => ShopFacts::shopUrl(),
            'dishes' => $dishes,
            'inCart' => array_map(static fn (DishTile $dish): DishInCart => DishInCart::of($dish->product), $dishes),
            'showsCategory' => $catalogue->mixesCategories(),
            'notice' => $catalogue->isAnswered
                ? new SearchNotice(__('Geen producten gevonden', 'minomarkt'), self::advice($catalogue->selection))
                : new SearchNotice(__('Zoeken lukt nu even niet', 'minomarkt'), __('Probeer het zo nog eens, of kies een categorie.', 'minomarkt')),
            'packages' => $packages !== null ? self::packages($packages, $catalogue->selection) : null,
            'about' => $overview?->isOn('show_content') ? self::about($overview, $catalogue) : null,
            'factsTitle' => $facts?->text('title'),
            'facts' => MenuFact::listOf($facts, ['clock' => Drawing::Clock, 'info' => Drawing::Cloche, 'user' => Drawing::Dinner]),
            'rest' => $blocks->except($hero, $overview, $packages, $facts),
        ];
    }

    private static function clear(CatalogueSelection $selection): PageLink
    {
        return $selection->search !== '' && CatalogueRows::removable($selection) === []
            ? new PageLink(__('Wis zoekwoord', 'minomarkt'), $selection->withoutSearch()->address()->forPage(1))
            : new PageLink(__('Wis filters', 'minomarkt'), ShopFacts::shopUrl());
    }

    private static function advice(CatalogueSelection $selection): string
    {
        return match (true) {
            $selection->search === '' => __('Probeer minder filters of bekijk een andere categorie.', 'minomarkt'),
            CatalogueRows::removable($selection) === [] => __('Probeer een ander woord.', 'minomarkt'),
            default => __('Probeer een ander woord of minder filters.', 'minomarkt'),
        };
    }

    /**
     * @return array<string, string>
     */
    private static function filterFields(CatalogueSelection $selection): array
    {
        return array_filter([
            CatalogueParameter::Search->value => $selection->search,
            CatalogueParameter::Allergen->value => ListChoices::join($selection->allergens),
        ], static fn (string $value): bool => $value !== '');
    }

    /**
     * @return array<string, string>
     */
    private static function searchFields(ListAddress $address): array
    {
        return array_filter(
            $address->parameters,
            static fn (string $value, string $name): bool => $value !== '' && $name !== CatalogueParameter::Search->value,
            ARRAY_FILTER_USE_BOTH,
        );
    }

    private static function title(CatalogueSelection $selection, ?PageBlock $hero): string
    {
        $group = $selection->archive === null ? CatalogueGroup::chosen($selection)?->title : null;
        $title = $group ?? ProductArchiveContext::title() ?? $hero?->text('title') ?? '';

        return HtmlText::plain($title);
    }

    /**
     * @return list<PageLink>
     */
    private static function trail(CatalogueSelection $selection): array
    {
        $links = PageTrail::links();
        $last = array_pop($links);

        return $last === null ? [] : [
            ...$links,
            $selection->archive === null && CatalogueGroup::chosen($selection) !== null ? new PageLink($last->title, ShopFacts::shopUrl()) : $last,
        ];
    }

    private static function list(Catalogue $catalogue): Listing
    {
        $selection = $catalogue->selection;
        $address = $selection->address();
        $count = count($catalogue->found);

        return new Listing(
            url: $address->url,
            count: match ($count) {
                0 => __('Geen producten', 'minomarkt'),
                default => sprintf(_n('%d product', '%d producten', $count, 'minomarkt'), $count),
            },
            isFiltered: $selection->search !== '' || CatalogueRows::removable($selection) !== [],
            search: new ListSearch(CatalogueParameter::Search->value, $selection->search, __('Zoek naar een product', 'minomarkt')),
            choices: null,
            pager: Pager::of($catalogue->shown->page, $catalogue->shown->pages, $address),
        );
    }

    private static function kinds(CatalogueSelection $selection): ?Listing
    {
        $choices = CatalogueRows::kinds($selection);

        return $choices === null ? null : new Listing(ShopFacts::shopUrl(), '', false, null, $choices, null);
    }

    /**
     * @return array{title: string, anchor: string, cards: list<BundleCard>, overview: PageLink}
     */
    private static function packages(PageBlock $block, CatalogueSelection $selection): array
    {
        $ids = array_map(intval(...), array_filter($block->values('selected_bundles'), is_numeric(...)));
        $bundles = $ids !== [] ? array_values(array_filter(array_map(Bundle::find(...), $ids))) : Bundle::published();
        $fitting = $selection->categories === [] ? [] : array_values(array_filter(
            $bundles,
            static fn (Bundle $bundle): bool => array_any($bundle->items, static fn ($item): bool => has_term($selection->categories, ProductTaxonomy::Category->value, $item->productId)),
        ));

        return [
            'title' => $block->text('title'),
            'anchor' => $block->anchor(),
            'cards' => BundleCard::inRow(array_slice($fitting !== [] ? $fitting : $bundles, 0, RowLimit::CARDS), [BundleCardTone::Sand]),
            'overview' => new PageLink(__('Bekijk alle pakketten', 'minomarkt'), BundleHub::url()),
        ];
    }

    /**
     * @return array{title: string, text: string, photo: Image|null, isRepeated: bool}
     */
    private static function about(PageBlock $overview, Catalogue $catalogue): array
    {
        $heading = ProductArchiveContext::heading();
        $description = ProductArchiveContext::description() ?? '';
        $favourite = get_post(Favourites::productIds()[0] ?? 0);
        $pictured = $heading !== null
            ? array_find($catalogue->found, static fn (CatalogueDish $dish): bool => has_post_thumbnail($dish->post))->post ?? $favourite
            : $favourite;

        return [
            'title' => HtmlText::plain($heading ?? $overview->text('title')),
            'text' => $heading !== null ? $description : wp_kses_post(wpautop($overview->html('content'))),
            'photo' => $pictured instanceof \WP_Post ? PostImage::of($pictured) : null,
            'isRepeated' => $heading !== null && HtmlText::plain($description) === ProductArchiveContext::intro(),
        ];
    }
}
