<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Pages\PageLink;
use App\Schema\ArchiveCrumb;
use App\Shop\ShopFacts;
use App\ThirdParty\ACF\PostTypes\PostTypeKnowledgeBase;
use App\ThirdParty\ACF\Taxonomies\TaxonomyKnowledgeBaseTopic;

/**
 * @phpstan-type ArticleCard array{id: int, title: string, url: string, excerpt: string, date: string, dateIso: string, readingTime: string, image: \Timber\Image|null}
 */
final class ArticleContext
{
    private const int WORDS_PER_MINUTE = 200;

    private const int EXCERPT_WORDS = 24;

    private const int RELATED_COUNT = 3;

    /**
     * @return array<string, mixed>
     */
    public static function build(\WP_Post $post, string $content): array
    {
        $archive = ArchiveCrumb::forPostType(PostTypeKnowledgeBase::$postTypeName);

        return [
            'opening' => [
                'title' => self::title($post),
                'text' => '',
                'photo' => PostImage::of($post),
                'actions' => [],
            ],
            'trail' => array_values(array_filter([
                new PageLink(__('Home', 'minomarkt'), home_url('/')),
                $archive !== null ? new PageLink($archive->name, $archive->url) : null,
            ])),
            'readingTime' => self::readingTime($post),
            'published' => self::publishedDate($post),
            'publishedIso' => (string) get_post_time('c', false, $post),
            'modified' => self::modifiedDate($post),
            'modifiedIso' => (string) get_post_modified_time('c', false, $post),
            'isUpdated' => get_post_modified_time('Y-m-d', false, $post) !== get_post_time('Y-m-d', false, $post),
            'content' => ArticleBody::animated($content),
            'cta' => [
                'title' => __('Zin gekregen?', 'minomarkt'),
                'text' => sprintf(__('Bestel online bij %1$s en haal je eten warm op in %2$s, %3$s.', 'minomarkt'), ShopFacts::name(), ShopFacts::locality(), ShopFacts::city()),
                'menuUrl' => ShopFacts::menuUrl(),
                'dishes' => ArticleDishes::linkedIn($content),
            ],
            'related' => self::related($post),
        ];
    }

    /**
     * @return list<ArticleCard>
     */
    public static function latest(int $limit, int $excludeId = 0): array
    {
        return self::cards([
            'posts_per_page' => $limit,
            'post__not_in' => $excludeId > 0 ? [$excludeId] : [],
        ]);
    }

    /**
     * @return ArticleCard
     */
    public static function card(\WP_Post $post): array
    {
        return [
            'id' => $post->ID,
            'title' => self::title($post),
            'url' => (string) get_permalink($post),
            'excerpt' => HtmlText::excerpt($post, self::EXCERPT_WORDS),
            'date' => self::publishedDate($post),
            'dateIso' => (string) get_post_time('c', false, $post),
            'readingTime' => self::readingTime($post),
            'image' => PostImage::of($post),
        ];
    }

    private static function title(\WP_Post $post): string
    {
        return html_entity_decode(get_the_title($post), ENT_QUOTES | ENT_HTML5);
    }

    public static function readingTime(\WP_Post $post): string
    {
        $words = count(preg_split('/\s+/u', HtmlText::plain($post->post_content), -1, PREG_SPLIT_NO_EMPTY) ?: []);

        return sprintf(__('%d min lezen', 'minomarkt'), max(1, (int) ceil($words / self::WORDS_PER_MINUTE)));
    }

    /**
     * @return list<ArticleCard>
     */
    private static function related(\WP_Post $post): array
    {
        $topics = wp_get_post_terms($post->ID, TaxonomyKnowledgeBaseTopic::$taxonomyName, ['fields' => 'ids']);
        $related = is_array($topics) && $topics !== [] ? self::cards([
            'posts_per_page' => self::RELATED_COUNT,
            'post__not_in' => [$post->ID],
            'tax_query' => [['taxonomy' => TaxonomyKnowledgeBaseTopic::$taxonomyName, 'terms' => $topics]],
        ]) : [];

        if (count($related) >= self::RELATED_COUNT) {
            return $related;
        }

        $seen = array_merge([$post->ID], array_column($related, 'id'));
        $fill = self::cards([
            'posts_per_page' => self::RELATED_COUNT - count($related),
            'post__not_in' => $seen,
        ]);

        return array_merge($related, $fill);
    }

    /**
     * @param array<string, mixed> $args
     * @return list<ArticleCard>
     */
    private static function cards(array $args): array
    {
        $posts = get_posts(array_merge([
            'post_type' => PostTypeKnowledgeBase::$postTypeName,
            'post_status' => 'publish',
            'orderby' => 'date',
            'order' => 'DESC',
            'no_found_rows' => true,
        ], $args));

        $cards = [];
        foreach ($posts as $post) {
            if ($post instanceof \WP_Post) {
                $cards[] = self::card($post);
            }
        }

        return $cards;
    }

    private static function publishedDate(\WP_Post $post): string
    {
        $value = get_the_date((string) get_option('date_format'), $post);

        return is_string($value) ? $value : '';
    }

    private static function modifiedDate(\WP_Post $post): string
    {
        $value = get_the_modified_date((string) get_option('date_format'), $post);

        return is_string($value) ? $value : '';
    }
}
