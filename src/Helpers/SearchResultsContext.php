<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Search\SearchResultGroup;
use App\Search\SearchSummary;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Facet\ProductOverviewSettingsResolver;

/**
 * @phpstan-import-type ProductCard from ProductCardContext
 * @phpstan-import-type ArticleCard from ArticleContext
 * @phpstan-type PageCard array{title: string, url: string, type: string, excerpt: string, image: \Timber\Image|null}
 * @phpstan-type SearchSection array{group: string, title: string, products: list<ProductCard>, bundles: list<array<string, mixed>>, articles: list<ArticleCard>, pages: list<PageCard>}
 */
final class SearchResultsContext
{
    private const int PAGE_EXCERPT_WORDS = 24;

    /**
     * @param list<\WP_Post> $posts
     * @return list<SearchSection>
     */
    public static function sections(array $posts): array
    {
        $settings = ProductOverviewSettingsResolver::current();
        $sections = [];

        foreach ($posts as $post) {
            $bundle = SearchResultGroup::forPost($post) === SearchResultGroup::Bundles ? self::bundle($post) : null;
            $group = self::groupFor($post, $bundle);
            $sections[$group->value] ??= [
                'group' => $group->value,
                'title' => $group->title(),
                'products' => [],
                'bundles' => [],
                'articles' => [],
                'pages' => [],
            ];

            if ($bundle !== null) {
                $sections[$group->value]['bundles'][] = BundleContext::build($bundle);
            } elseif ($group === SearchResultGroup::Products) {
                $sections[$group->value]['products'][] = ProductCardContext::build($post, $settings);
            } elseif ($group === SearchResultGroup::Articles) {
                $sections[$group->value]['articles'][] = ArticleContext::card($post);
            } else {
                $sections[$group->value]['pages'][] = self::pageCard($post);
            }
        }

        return array_values($sections);
    }

    private static function groupFor(\WP_Post $post, ?Bundle $bundle): SearchResultGroup
    {
        $group = SearchResultGroup::forPost($post);

        return $group === SearchResultGroup::Bundles && $bundle === null ? SearchResultGroup::Pages : $group;
    }

    private static function bundle(\WP_Post $post): ?Bundle
    {
        $bundle = Bundle::find($post->ID);
        if ($bundle === null) {
            error_log('[Mino Search] Bundle ' . $post->ID . ' could not be loaded; shown as a page result');
        }

        return $bundle;
    }

    /**
     * @return PageCard
     */
    private static function pageCard(\WP_Post $post): array
    {
        $postType = get_post_type_object($post->post_type);

        return [
            'title' => html_entity_decode(get_the_title($post), ENT_QUOTES | ENT_HTML5),
            'url' => (string) get_permalink($post),
            'type' => $postType instanceof \WP_Post_Type ? (string) $postType->labels->singular_name : '',
            'excerpt' => SearchSummary::excerpt($post, self::PAGE_EXCERPT_WORDS, HtmlText::plain($post->post_content)),
            'image' => PostImage::of($post),
        ];
    }
}
