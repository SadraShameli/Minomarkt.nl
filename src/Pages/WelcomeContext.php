<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\DishTile;
use App\Helpers\ProductSelection;
use App\Homepage\HomeSteps;
use App\Schema\PageTrail;
use App\Shop\ShopFacts;
use App\ThirdParty\ACF\Blocks\BlockOrderingFacts;
use App\ThirdParty\ACF\Blocks\BlockProductSelection;
use App\ThirdParty\ACF\Blocks\BlockShopHero;
use App\ThirdParty\ACF\Blocks\BlockWelcomeOffer;
use App\ThirdParty\Woo\WelcomeOffer\WelcomeOfferRepository;
use App\ThirdParty\Woo\WelcomeOffer\WelcomeOfferState;

final class WelcomeContext
{
    private const int MOST_DISHES = 6;

    /**
     * @return array<string, mixed>
     */
    public static function build(PageBlocks $blocks, \WP_Post $page): array
    {
        $hero = $blocks->first(BlockShopHero::$blockName);
        $welcome = $blocks->first(BlockWelcomeOffer::$blockName);
        $selection = $blocks->first(BlockProductSelection::$blockName);
        $facts = $blocks->first(BlockOrderingFacts::$blockName);
        $offer = WelcomeOfferRepository::current();
        $opening = PageOpening::of($hero, $page);

        return [
            'opening' => $opening,
            'trail' => PageTrail::endingWith($opening->title),
            'offer' => $offer,
            'offerState' => match (true) {
                $offer === null => null,
                $offer->landingPageId === $page->ID => WelcomeOfferState::forVisitor($offer),
                default => WelcomeOfferState::Available,
            },
            'cartUrl' => wc_get_cart_url(),
            'order' => new PageLink(__('Kies je gerechten', 'minomarkt'), ShopFacts::menuUrl()),
            'favourites' => $selection !== null ? [
                'title' => $selection->text('title'),
                'text' => $selection->text('description'),
                'dishes' => array_slice(DishTile::listOf(ProductSelection::build($selection->values('selected_products'))), 0, self::MOST_DISHES),
                'action' => PageAction::fromFields($selection),
            ] : null,
            'steps' => HomeSteps::onFrontPage(),
            'benefits' => $welcome !== null ? [
                'title' => $welcome->text('title'),
                'text' => $welcome->text('description'),
                'items' => WelcomeBenefit::listOf($welcome),
            ] : null,
            'facts' => $facts !== null ? ['title' => $facts->text('title'), 'items' => WelcomeFact::all()] : null,
            'rest' => $blocks->except($hero, $welcome, $selection, $facts),
        ];
    }
}
