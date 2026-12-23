<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Helpers\ArticleContext;
use App\Helpers\OpeningHoursTable;
use App\Helpers\OpeningStatus;
use App\Pages\Drawing;
use App\Pages\PageBlock;
use App\Pages\PageBlocks;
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

    private const string STEP_NUMBER = '/^\d+\.\s*/';

    private const int ALL_ARTICLES = -1;

    /** @var list<Drawing> */
    private const array STEP_DRAWINGS = [Drawing::Pizza, Drawing::Clock, Drawing::Bag];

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
            'shop' => self::shop(),
            'catering' => self::catering($catering),
            'reviews' => self::reviews($blocks, $groups[0]->dishes[0]),
            'steps' => ['title' => $steps->text('title'), 'items' => self::steps($steps)],
            'articles' => ['title' => $articles->text('title'), 'cards' => ArticleContext::latest(self::ALL_ARTICLES)],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function shop(): array
    {
        return [
            'status' => OpeningStatus::build(),
            'intro' => sprintf(
                __('Je vindt ons in %1$s, %2$s in %3$s. Parkeren is gratis.', 'minomarkt'),
                ShopFacts::locality(),
                ShopFacts::street(),
                ShopFacts::city(),
            ),
            'facts' => [
                new HomeFact(__('Grill', 'minomarkt'), Drawing::Grill),
                new HomeFact(__('Halal slager', 'minomarkt'), Drawing::Butcher),
                new HomeFact(__('Supermarkt', 'minomarkt'), Drawing::Groceries, __('Turkse en Perzische supermarkt', 'minomarkt')),
                new HomeFact(__('Pakketpunt', 'minomarkt'), Drawing::Parcel),
            ],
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
            'text' => __('Huisgemaakte pizza\'s, schotels en salades voor een verjaardag, bijeenkomst of etentje.', 'minomarkt'),
            'facts' => [
                new HomeFact(__('Verjaardag', 'minomarkt'), Drawing::Birthday),
                new HomeFact(__('Bijeenkomst', 'minomarkt'), Drawing::Gathering),
                new HomeFact(__('Etentje', 'minomarkt'), Drawing::Dinner),
            ],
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

    /**
     * @return list<HomeStep>
     */
    private static function steps(PageBlock $block): array
    {
        $steps = [];
        foreach ($block->rows('icons') as $index => $row) {
            $drawing = self::STEP_DRAWINGS[$index] ?? null;
            if ($drawing !== null) {
                $title = $row->text('title');
                $steps[] = new HomeStep(preg_replace(self::STEP_NUMBER, '', $title) ?? $title, $row->text('content'), $drawing);
            }
        }

        return $steps;
    }
}
