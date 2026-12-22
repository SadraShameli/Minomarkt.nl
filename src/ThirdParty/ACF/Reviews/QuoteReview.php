<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Reviews;

use App\Helpers\HtmlText;
use App\Helpers\ReviewAttribution;

final readonly class QuoteReview
{
    private const string PICTOGRAPHS = '/[\p{Extended_Pictographic}\x{1F3FB}-\x{1F3FF}\x{200D}\x{FE0F}]+/u';

    private function __construct(
        public string $name,
        public int $image,
        public string $role,
        public string $quote,
    ) {
    }

    public static function fromPost(\WP_Post $post): ?self
    {
        $quote = get_field('quote', $post->ID);
        $name = trim($post->post_title);

        if ($name === '' || !is_string($quote) || trim(wp_strip_all_tags($quote)) === '') {
            return null;
        }

        $image = get_field('image', $post->ID);
        $role = get_field('role', $post->ID);

        return new self(
            name: $name,
            image: is_numeric($image) ? max(0, (int) $image) : 0,
            role: is_string($role) ? ReviewAttribution::distinct($name, $role) : '',
            quote: $quote,
        );
    }

    public function plainQuote(): string
    {
        return HtmlText::plain(preg_replace(self::PICTOGRAPHS, ' ', $this->quote) ?? $this->quote);
    }
}
