<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Helpers\ArticleContext;
use App\Helpers\OpeningHoursTable;
use App\Helpers\OpeningStatus;
use App\Pages\PageBlock;
use App\Pages\PageBlocks;
use App\Photos\LibraryPhoto;
use App\Photos\ThemePhoto;
use App\Shop\ShopFacts;
use App\ThirdParty\ACF\Blocks\BlockCounter;
use App\ThirdParty\ACF\Blocks\BlockLatestArticles;
use App\ThirdParty\ACF\Blocks\BlockProductSelection;
use App\ThirdParty\ACF\Blocks\BlockShopHero;
use App\ThirdParty\ACF\Blocks\BlockSplitContent;
use App\ThirdParty\ACF\Blocks\BlockSplitIcon;
use App\ThirdParty\ACF\Reviews\QuoteReviews;
use Timber\Image;

final class HomeContext
{
    private const string CATERING_PATH = 'catering';

    private const int ALL_ARTICLES = -1;

    public static function isCatering(PageBlock $block): bool
    {
        return $block->linksTo(self::CATERING_PATH);
    }

    /**
     * @return array<string, mixed>|null
     */
    public static function build(\WP_Post $page): ?array
    {
        $blocks = PageBlocks::of($page);
        $hero = $blocks->first(BlockShopHero::$blockName);
        $selection = $blocks->first(BlockProductSelection::$blockName);
        $steps = $blocks->first(BlockSplitIcon::$blockName);
        $catering = $blocks->linkingTo(BlockSplitContent::$blockName, self::CATERING_PATH);
        $shop = $blocks->first(BlockSplitContent::$blockName, $catering);
        $articles = $blocks->first(BlockLatestArticles::$blockName);
        if ($hero === null || $selection === null || $steps === null || $catering === null || $articles === null) {
            error_log('[Mino Homepage] The front page misses a block the homepage reads; showing the page content instead.');

            return null;
        }

        $groups = DishGroups::build($selection->values('selected_products'));
        if ($groups === []) {
            return null;
        }

        return [
            'title' => $hero->text('title'),
            'opening' => DishOpening::fromField($selection->text(DishOpening::FIELD)),
            'groups' => $groups,
            'overview' => $selection->link('button_link'),
            'shop' => self::shop($shop),
            'catering' => self::catering($catering),
            'reviews' => self::reviews($blocks, $groups[0]->dishes[0]),
            'steps' => HomeSteps::of($steps),
            'articles' => ['title' => $articles->text('title'), 'cards' => ArticleContext::latest(self::ALL_ARTICLES)],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function shop(?PageBlock $block): array
    {
        $address = sprintf(
            __('Je vindt ons in %1$s, %2$s in %3$s.', 'minomarkt'),
            ShopFacts::locality(),
            ShopFacts::street(),
            ShopFacts::city(),
        );

        return [
            'photo' => LibraryPhoto::of($block?->image('image')) ?? ThemePhoto::Shop,
            'status' => OpeningStatus::build(),
            'intro' => trim($address . ' ' . ($block?->text('description') ?? '')),
            'facts' => HomeFact::listOf($block),
            'hours' => OpeningHoursTable::build(),
            'locality' => ShopFacts::locality(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function catering(PageBlock $block): array
    {
        return [
            'title' => $block->text('title'),
            'photo' => LibraryPhoto::of($block->image('image')) ?? ThemePhoto::Catering,
            'text' => $block->text('description'),
            'facts' => HomeFact::listOf($block),
            'link' => $block->link('button_link'),
        ];
    }

    /**
     * @return array{rating: StarRating|null, photo: Image, items: list<HomeReview>}
     */
    private static function reviews(PageBlocks $blocks, Dish $dish): array
    {
        $counter = $blocks->first(BlockCounter::$blockName);
        $quotes = $blocks->first(QuoteReviews::BLOCK_NAME);

        return [
            'rating' => $counter !== null ? StarRating::fromBlock($counter) : null,
            'photo' => $dish->photo,
            'items' => $quotes !== null ? array_map(HomeReview::fromQuote(...), QuoteReviews::selected($quotes->values('selected_quotes'))) : [],
        ];
    }
}
