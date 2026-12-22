<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Pages\Drawing;
use App\ThirdParty\ACF\Reviews\QuoteReview;

final readonly class HomeReview
{
    private function __construct(
        public string $quote,
        public string $name,
        public Drawing $drawing,
    ) {
    }

    public static function fromQuote(QuoteReview $review): self
    {
        $quote = $review->plainQuote();

        return new self($quote, $review->name, Drawing::forReview($quote));
    }
}
