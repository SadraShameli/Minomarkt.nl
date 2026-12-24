<?php

declare(strict_types=1);

namespace App\Pages;

use App\ThirdParty\ACF\Reviews\QuoteReview;
use Timber\Image;
use Timber\Timber;

final readonly class PageReview
{
    private function __construct(
        public string $quote,
        public string $name,
        public string $role,
        public ?Image $photo,
    ) {
    }

    public static function fromQuote(QuoteReview $review): self
    {
        return new self($review->plainQuote(), $review->name, $review->role, $review->image > 0 ? Timber::get_image($review->image) : null);
    }
}
