<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\HtmlText;
use App\Search\SearchSummary;

final readonly class SearchPageCard
{
    private const int EXCERPT_WORDS = 24;

    private function __construct(
        public string $title,
        public string $url,
        public string $excerpt,
    ) {
    }

    public static function of(\WP_Post $post): self
    {
        return new self(
            title: HtmlText::plain(get_the_title($post)),
            url: (string) get_permalink($post),
            excerpt: SearchSummary::excerpt($post, self::EXCERPT_WORDS, HtmlText::plain($post->post_content)),
        );
    }
}
