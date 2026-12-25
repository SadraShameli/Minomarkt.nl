<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Helpers\HtmlText;
use App\Helpers\PostImage;
use App\Search\DishWords;
use App\Search\SearchablePostTypes;
use App\Search\SearchableTaxonomies;
use App\Search\SearchPostTypeWeights;
use App\Search\SearchResultGroup;
use App\Search\SearchSummary;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Woo\HiddenDefaultProductCategory;

final class AlgoliaRecordFactory
{
    private const string BLOCK_NAME_KEY = 'blockName';

    private const string IMAGE_SIZE = 'thumbnail';

    private const int EXCERPT_WORDS = 24;

    private const int CONTENT_CHARACTERS = 4000;

    /** @var list<string> */
    private const array SEARCHABLE_PRODUCT_VISIBILITIES = ['visible', 'search'];

    public function fromPost(\WP_Post $post): ?AlgoliaRecord
    {
        if (!$this->isIndexable($post)) {
            return null;
        }

        $group = SearchResultGroup::forPost($post);
        $content = $this->content($post);
        $title = HtmlText::plain(get_the_title($post));
        $categories = $this->categories($post);
        $isDish = in_array($group, [SearchResultGroup::Products, SearchResultGroup::Bundles], true);

        return new AlgoliaRecord(
            objectId: (string) $post->ID,
            postType: $post->post_type,
            group: $group->value,
            groupTitle: $group->title(),
            title: $title,
            dishName: $isDish ? $title : '',
            titleWords: $isDish ? DishWords::ofName($title) : [],
            excerpt: SearchSummary::excerpt($post, self::EXCERPT_WORDS, $content),
            excerptWords: $isDish ? DishWords::ofText(SearchSummary::of($post)) : [],
            content: $content !== '' ? $content : mb_substr(SearchSummary::of($post), 0, self::CONTENT_CHARACTERS),
            categories: $categories,
            categoryWords: $isDish ? DishWords::ofText(implode(' ', [...$categories, $group->title()])) : [],
            url: (string) get_permalink($post),
            image: $this->image($post),
            weight: SearchPostTypeWeights::for($post->post_type),
            salesRank: AlgoliaSalesRanking::rankOf($post->ID),
        );
    }

    private function isIndexable(\WP_Post $post): bool
    {
        if ($post->post_status !== PostStatus::Publish->value || $post->post_password !== '' || !in_array($post->post_type, SearchablePostTypes::all(), true)) {
            return false;
        }

        if ($post->post_type !== PostType::Product->value) {
            return true;
        }

        $product = wc_get_product($post->ID);

        return $product instanceof \WC_Product && in_array($product->get_catalog_visibility(), self::SEARCHABLE_PRODUCT_VISIBILITIES, true);
    }

    private function content(\WP_Post $post): string
    {
        $previousPost = self::swapGlobalPost($post);
        $skipUnindexedBlocks = static function (?string $preRendered, array $block): ?string {
            $name = $block[self::BLOCK_NAME_KEY] ?? null;

            return is_string($name) && in_array($name, BaseBlock::unindexedBlockTypeNames(), true) ? '' : $preRendered;
        };

        add_filter('pre_render_block', $skipUnindexedBlocks, 10, 2);

        try {
            return mb_substr(HtmlText::plain(do_blocks($post->post_content)), 0, self::CONTENT_CHARACTERS);
        } finally {
            remove_filter('pre_render_block', $skipUnindexedBlocks, 10);
            self::swapGlobalPost($previousPost);
        }
    }

    private static function swapGlobalPost(?\WP_Post $next): ?\WP_Post
    {
        global $post;
        $previous = $post instanceof \WP_Post ? $post : null;
        $post = $next;

        return $previous;
    }

    /**
     * @return list<string>
     */
    private function categories(\WP_Post $post): array
    {
        $hiddenTermId = HiddenDefaultProductCategory::defaultTerm()?->term_id;
        $names = [];

        foreach (SearchableTaxonomies::all() as $taxonomy) {
            $terms = get_the_terms($post, $taxonomy);
            if (!is_array($terms)) {
                continue;
            }

            foreach ($terms as $term) {
                if ($term->term_id !== $hiddenTermId) {
                    $names[] = HtmlText::plain($term->name);
                }
            }
        }

        $names = array_values(array_unique($names));
        sort($names, SORT_STRING | SORT_FLAG_CASE);

        return $names;
    }

    private function image(\WP_Post $post): ?string
    {
        $photo = Bundle::find($post->ID)?->squareImage() ?? PostImage::of($post);
        $source = $photo?->src(self::IMAGE_SIZE) ?? '';

        return $source !== '' ? $source : null;
    }
}
