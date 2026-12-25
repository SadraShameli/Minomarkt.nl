<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Addresses\SitePage;
use App\Pages\CateringAmounts;
use App\Pages\PageBlocks;
use App\Pages\PageLink;
use App\Shop\ShopFacts;
use App\ThirdParty\ACF\Blocks\BlockForm;

final readonly class ArticleInvitation
{
    /**
     * @param list<DishTile> $dishes
     */
    private function __construct(
        public string $title,
        public string $text,
        public PageLink $action,
        public bool $isOrder = false,
        public array $dishes = [],
    ) {
    }

    public static function for(\WP_Post $article, string $content): self
    {
        return self::toCatering($article) ?? new self(
            __('Zin gekregen?', 'minomarkt'),
            HtmlText::withWholePlaceNames(sprintf(__('Bestel online bij %1$s en haal je eten warm op in %2$s, %3$s.', 'minomarkt'), ShopFacts::name(), ShopFacts::locality(), ShopFacts::city())),
            new PageLink(__('Bestel online', 'minomarkt'), ShopFacts::shopUrl()),
            isOrder: true,
            dishes: ArticleDishes::linkedIn($content),
        );
    }

    private static function toCatering(\WP_Post $article): ?self
    {
        $page = get_post(SitePage::Catering->id());
        $url = SitePage::Catering->url();
        $form = $page instanceof \WP_Post && $url !== '' ? PageBlocks::of($page)->first(BlockForm::$blockName) : null;
        if ($form === null || (int) $form->text(CateringAmounts::ARTICLE) !== $article->ID) {
            return null;
        }

        return new self(
            __('Eten voor een groep?', 'minomarkt'),
            __('Vertel ons de datum, het aantal personen en je wensen. We nemen contact met je op over het menu, de prijs en het afhalen.', 'minomarkt'),
            new PageLink(__('Catering aanvragen', 'minomarkt'), $url . ($form->anchor() === '' ? '' : '#' . $form->anchor())),
        );
    }
}
