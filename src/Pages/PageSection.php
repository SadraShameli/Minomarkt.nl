<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Config\OptionsRepository;
use App\Helpers\ArticleContext;
use App\Helpers\BundleCard;
use App\Helpers\ContactDetails;
use App\Helpers\DishTile;
use App\Helpers\ProductSelection;
use App\Homepage\HomeFact;
use App\Listing\RowLimit;
use App\Shop\ShopFacts;
use App\ThirdParty\ACF\Blocks\BlockBundle;
use App\ThirdParty\ACF\Blocks\BlockLatestArticles;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;
use App\ThirdParty\Woo\WelcomeOffer\WelcomeOfferRepository;
use Timber\Image;

final readonly class PageSection
{
    /**
     * @param list<string> $lines
     * @param list<Image> $photos
     * @param list<PageAction> $actions
     */
    private function __construct(
        public string $anchor,
        public string $title,
        public string $text = '',
        public array $lines = [],
        public array $photos = [],
        public array $actions = [],
        public ?SectionPart $part = null,
    ) {
    }

    public static function of(PageBlock $block): ?self
    {
        $section = match ($block->name) {
            'shop-hero' => self::plain($block, photos: [$block->image('image')], actions: PageAction::listOf($block), lines: [$block->text('eyebrow')]),
            'hero-header-compact' => new self($block->anchor(), $block->text('title')),
            'split-content' => self::plain($block, photos: [$block->image('image')], lines: self::facts($block)),
            'image-grid' => self::plain($block, photos: array_map(static fn (PageRow $row): ?Image => $row->image('image'), $block->rows('items')), actions: PageAction::listOf($block, 'items', 'link')),
            'photo-gallery' => self::plain($block, photos: $block->images('images')),
            'counter' => new self($block->anchor(), '', lines: self::numbers($block)),
            'split-icon' => self::plain($block, new SectionPart('components/drawing-list.twig', ['items' => PageItem::listOf($block)])),
            'product-overview' => $block->isOn('show_content') ? new self($block->anchor(), $block->text('title'), $block->html('content')) : null,
            'welcome-offer' => self::welcomeOffer($block),
            'accordion' => self::questions($block),
            'slider-quote' => self::reviews($block),
            'google-map' => self::visit($block),
            'company-details' => self::plain($block, new SectionPart('components/contact-details.twig', ['details' => [...ContactDetails::build(), ...ContactDetails::company()]])),
            'form' => self::form($block),
            'product-selection' => self::dishes($block),
            BlockBundle::$blockName => self::packages($block),
            BlockLatestArticles::$blockName => self::articles($block, max(1, (int) $block->text(BlockLatestArticles::FIELD_COUNT))),
            'knowledge-base' => self::articles($block, -1),
            default => null,
        };

        return $section !== null && $section->hasContent() ? $section : null;
    }

    private function hasContent(): bool
    {
        return $this->title !== '' || $this->text !== '' || $this->lines !== [] || $this->photos !== [] || $this->actions !== [] || $this->part !== null;
    }

    /**
     * @param list<Image|null> $photos
     * @param list<PageAction>|null $actions
     * @param list<string> $lines
     */
    private static function plain(PageBlock $block, ?SectionPart $part = null, array $photos = [], ?array $actions = null, array $lines = []): self
    {
        return new self(
            $block->anchor(),
            $block->text('title'),
            $block->html('description'),
            array_values(array_filter($lines)),
            array_values(array_filter($photos)),
            $actions ?? array_values(array_filter([PageAction::fromFields($block)])),
            $part,
        );
    }

    /**
     * @return list<string>
     */
    private static function numbers(PageBlock $block): array
    {
        return array_map(
            static fn (PageRow $row): string => trim(sprintf('%s %s %s %s', $row->text('prefix'), $row->text('number'), $row->text('suffix'), $row->text('text'))),
            $block->rows('items'),
        );
    }

    /**
     * @return list<string>
     */
    private static function facts(PageBlock $block): array
    {
        return array_map(static fn (HomeFact $fact): string => trim($fact->label . ' ' . $fact->description), HomeFact::listOf($block));
    }

    private static function welcomeOffer(PageBlock $block): ?self
    {
        $offer = WelcomeOfferRepository::current();

        return $offer === null ? null : new self(
            $block->anchor(),
            $block->text('title'),
            $block->html('description'),
            [
                $offer->discount,
                __('Wordt automatisch toegepast in je winkelmandje.', 'minomarkt'),
                sprintf(__('Of gebruik de code %s', 'minomarkt'), mb_strtoupper($offer->code)),
                ...$offer->conditions(),
                ...array_map(static fn (WelcomeBenefit $benefit): string => $benefit->text, WelcomeBenefit::listOf($block)),
            ],
            actions: [PageAction::to(new PageLink(__('Kies je gerechten', 'minomarkt'), ShopFacts::menuUrl()))],
        );
    }

    private static function questions(PageBlock $block): ?self
    {
        $questions = PageQuestions::of($block);

        return $questions === null ? null : self::plain($block, new SectionPart('components/questions.twig', ['questions' => $questions]));
    }

    private static function reviews(PageBlock $block): ?self
    {
        $reviews = PageReviews::of($block);

        return $reviews === null ? null : new self($block->anchor(), '', part: new SectionPart('components/review-slider.twig', ['reviews' => $reviews]));
    }

    private static function visit(PageBlock $block): self
    {
        $visit = PageVisit::of($block);
        $options = OptionsRepository::instance()->raw();

        return new self($visit->anchor, $visit->title, $visit->text, part: new SectionPart('section/visit.twig', [
            'visit' => $visit,
            'api' => $options['api'] ?? [],
            'address' => $options['address'] ?? [],
            'name' => ShopFacts::name(),
        ]));
    }

    private static function form(PageBlock $block): ?self
    {
        $form = PageForm::of($block);

        return $form === null ? null : self::plain($block, new SectionPart('components/form-card.twig', ['form' => $form]));
    }

    private static function dishes(PageBlock $block): ?self
    {
        $dishes = DishTile::listOf(ProductSelection::build($block->values('selected_products')));

        return $dishes === [] ? null : self::plain($block, new SectionPart('section/dishes.twig', ['dishes' => $dishes, 'title' => $block->text('title')]));
    }

    private static function packages(PageBlock $block): ?self
    {
        $chosen = array_map(intval(...), array_filter($block->values('selected_bundles'), is_numeric(...)));
        $packages = $chosen !== [] ? array_values(array_filter(array_map(Bundle::find(...), $chosen))) : Bundle::published();

        return $packages === [] ? null : self::plain(
            $block,
            new SectionPart('section/packages.twig', ['cards' => BundleCard::inRow(array_slice($packages, 0, RowLimit::CARDS))]),
            actions: [PageAction::to(new PageLink(__('Bekijk alle pakketten', 'minomarkt'), BundleHub::url()), isText: true)],
        );
    }

    private static function articles(PageBlock $block, int $limit): ?self
    {
        $cards = ArticleContext::latest($limit, (int) get_the_ID());

        return $cards === [] ? null : self::plain($block, new SectionPart('components/article-tiles.twig', ['cards' => $cards]));
    }
}
