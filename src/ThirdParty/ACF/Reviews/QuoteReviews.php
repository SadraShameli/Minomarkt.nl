<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Reviews;

use App\Core\Content\PostStatus;
use App\ThirdParty\ACF\PostTypes\PostTypeQuote;

final class QuoteReviews
{
    public const string BLOCK_NAME = 'slider-quote';

    private const string ALL_QUOTES_KEY = 'all';

    /** @var array<string, list<QuoteReview>> */
    private static array $selections = [];

    /**
     * @param array<array-key, int|string> $selection
     * @return list<QuoteReview>
     */
    public static function selected(array $selection): array
    {
        $ids = [];
        foreach ($selection as $value) {
            if ((is_int($value) || (is_string($value) && ctype_digit($value))) && (int) $value > 0) {
                $ids[] = (int) $value;
            }
        }

        if ($selection !== [] && $ids === []) {
            return [];
        }

        $ids = array_values(array_unique($ids));
        $key = $ids === [] ? self::ALL_QUOTES_KEY : implode(',', $ids);
        if (isset(self::$selections[$key])) {
            return self::$selections[$key];
        }

        $args = [
            'post_type' => PostTypeQuote::$postTypeName,
            'posts_per_page' => -1,
            'post_status' => PostStatus::Publish->value,
            'orderby' => 'menu_order',
            'order' => 'ASC',
        ];

        if ($ids !== []) {
            $args['post__in'] = $ids;
            $args['orderby'] = 'post__in';
        }

        $items = [];
        foreach (get_posts($args) as $post) {
            if (!$post instanceof \WP_Post) {
                continue;
            }

            $item = QuoteReview::fromPost($post);
            if ($item !== null) {
                $items[] = $item;
            }
        }

        return self::$selections[$key] = $items;
    }
}
