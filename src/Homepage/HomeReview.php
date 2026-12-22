<?php

declare(strict_types=1);

namespace App\Homepage;

use App\Helpers\HtmlText;
use App\ThirdParty\ACF\Reviews\QuoteReview;

final readonly class HomeReview
{
    private const string PICTOGRAPHS = '/[\p{Extended_Pictographic}\x{1F3FB}-\x{1F3FF}\x{200D}\x{FE0F}]+/u';

    private function __construct(
        public string $quote,
        public string $name,
        public Drawing $drawing,
    ) {
    }

    public static function fromQuote(QuoteReview $review): self
    {
        $quote = HtmlText::plain(preg_replace(self::PICTOGRAPHS, ' ', $review->quote) ?? $review->quote);

        return new self($quote, $review->name, Drawing::forReview($quote));
    }
}
