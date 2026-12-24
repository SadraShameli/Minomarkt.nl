<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\ACF\Reviews\QuoteReviews;

final readonly class PageReviews
{
    /**
     * @param list<PageReview> $items
     */
    private function __construct(
        public string $title,
        public array $items,
        public ?PageAction $action,
        public ?string $reviewUrl,
    ) {
    }

    public static function of(?PageBlock $block): ?self
    {
        $quotes = $block !== null ? QuoteReviews::selected($block->values('selected_quotes')) : [];

        return $block === null || $quotes === [] ? null : new self(
            $block->text('title'),
            array_map(PageReview::fromQuote(...), $quotes),
            PageAction::fromFields($block),
            OptionsRepository::instance()->reviews()->googleReviewUrl(),
        );
    }
}
