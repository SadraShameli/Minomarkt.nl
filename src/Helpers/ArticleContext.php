<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Content\PostStatus;
use App\Reading\TextHeadings;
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

    private const int CONTENTS_FROM = 3;

    /**
     * @return array<string, mixed>
     */
    public static function build(\WP_Post $post, string $content): array
    {
        $headings = TextHeadings::read($content);

        return [
            'opening' => [
                'title' => self::title($post),
                'text' => '',
                'photo' => PostImage::of($post),
                'actions' => [],
            ],
            'readingTime' => self::readingTime($post),
            'published' => self::publishedDate($post),
            'publishedIso' => (string) get_post_time('c', false, $post),
            'modified' => self::modifiedDate($post),
            'modifiedIso' => (string) get_post_modified_time('c', false, $post),
            'isUpdated' => get_post_modified_time('Y-m-d', false, $post) !== get_post_time('Y-m-d', false, $post),
            'content' => HtmlText::withWholePlaceNames(ArticleBody::animated(ArticleDishLinks::addTo($headings->mark($content)))),
            'sections' => count($headings->sections) >= self::CONTENTS_FROM ? array_values($headings->sections) : [],
            'cta' => ArticleInvitation::for($post, $content),
            'related' => self::related($post),
        ];
    }

    /**
     * @return list<ArticleCard>
     */
    public static function latest(int $limit, int $excludeId = 0): array
    {
        return array_map(self::card(...), self::published([
            'posts_per_page' => $limit,
            'post__not_in' => $excludeId > 0 ? [$excludeId] : [],
        ]));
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
            'excerpt' => HtmlText::withWholePlaceNames(HtmlText::excerpt($post, self::EXCERPT_WORDS)),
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

        return HtmlText::unbroken(sprintf(__('%d min lezen', 'minomarkt'), max(1, (int) ceil($words / self::WORDS_PER_MINUTE))));
    }

    /**
     * @return list<ArticleCard>
     */
    private static function related(\WP_Post $post): array
    {
        $articles = self::published(['posts_per_page' => -1]);
        $place = array_search($post->ID, array_column($articles, 'ID'), true);
        $others = $place === false ? $articles : [...array_slice($articles, $place + 1), ...array_slice($articles, 0, $place)];
        $topics = self::topicsOf($post);
        $isKindred = static fn (\WP_Post $article): bool => array_intersect(self::topicsOf($article), $topics) !== [];
        $nearest = [
            ...array_filter($others, $isKindred),
            ...array_filter($others, static fn (\WP_Post $article): bool => !$isKindred($article)),
        ];

        return array_map(self::card(...), array_slice($nearest, 0, self::RELATED_COUNT));
    }

    /**
     * @return list<int>
     */
    private static function topicsOf(\WP_Post $post): array
    {
        $topics = get_the_terms($post, TaxonomyKnowledgeBaseTopic::$taxonomyName);

        return is_array($topics) ? array_column($topics, 'term_id') : [];
    }

    /**
     * @param array<string, mixed> $args
     * @return list<\WP_Post>
     */
    private static function published(array $args): array
    {
        $posts = get_posts(array_merge([
            'post_type' => PostTypeKnowledgeBase::$postTypeName,
            'post_status' => PostStatus::Publish->value,
            'orderby' => ['date' => 'DESC', 'ID' => 'DESC'],
            'no_found_rows' => true,
        ], $args));

        return array_values(array_filter($posts, static fn (mixed $post): bool => $post instanceof \WP_Post));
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
