<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Reviews;

use App\ThirdParty\ACF\PostTypes\PostTypeQuote;

final class QuoteReviews
{
    public const string BLOCK_NAME = 'slider-quote';

    private const string ALL_QUOTES_KEY = 'all';

    /** @var array<string, list<QuoteReview>> */
    private static array $selections = [];

    private static ?bool $homepageHasValidSlider = null;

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
            'post_status' => 'publish',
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

    public static function prefersHomepageSlider(): bool
    {
        if (!is_front_page()) {
            return false;
        }

        if (self::$homepageHasValidSlider !== null) {
            return self::$homepageHasValidSlider;
        }

        $homepage = get_post((int) get_option('page_on_front'));
        if (!$homepage instanceof \WP_Post) {
            return self::$homepageHasValidSlider = false;
        }

        return self::$homepageHasValidSlider = self::hasValidSlider(new \WP_Block_List(parse_blocks($homepage->post_content)));
    }

    private static function hasValidSlider(\WP_Block_List $blocks): bool
    {
        foreach ($blocks as $block) {
            if (!$block instanceof \WP_Block) {
                continue;
            }

            if ($block->name === 'acf/block-' . self::BLOCK_NAME) {
                $data = $block->attributes['data'] ?? null;
                $selection = is_array($data) ? (($data['selected_quotes'] ?? []) ?: []) : [];

                if (is_array($selection) && self::selected($selection) !== []) {
                    return true;
                }
            }

            if (count($block->inner_blocks) > 0 && self::hasValidSlider($block->inner_blocks)) {
                return true;
            }
        }

        return false;
    }
}
