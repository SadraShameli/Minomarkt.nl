<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\ArticleBody;
use App\Helpers\ArticleContext;
use App\Helpers\HtmlText;
use App\Reading\TextHeadings;
use Timber\Timber;

final class PlainPageContext
{
    private const int CONTENTS_FROM = 3;

    /**
     * @return array<string, mixed>
     */
    public static function build(\WP_Post $page, string $content): array
    {
        $photo = get_post_thumbnail_id($page);

        return self::page(
            PageOpening::plain(HtmlText::plain(get_the_title($page)), HtmlText::plain($page->post_excerpt), $photo !== false && $photo > 0 ? Timber::get_image($photo) : null),
            $content,
        );
    }

    /**
     * @return array<string, mixed>
     */
    public static function ofPlugin(string $content): array
    {
        return self::page(
            PageOpening::plain(HtmlText::plain(is_singular() ? get_the_title() : get_the_archive_title())),
            $content,
        );
    }

    /**
     * @return array<string, mixed>
     */
    public static function ofList(): array
    {
        $posts = array_values(array_filter($GLOBALS['wp_query']->posts ?? [], static fn (mixed $post): bool => $post instanceof \WP_Post));

        return [
            ...self::page(PageOpening::plain(HtmlText::plain(get_the_archive_title()), HtmlText::plain(get_the_archive_description())), ''),
            'cards' => array_map(ArticleContext::card(...), $posts),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function page(PageOpening $opening, string $content): array
    {
        $headings = TextHeadings::read($content);

        return [
            'opening' => $opening,
            'drawing' => Drawing::Cloche,
            'sections' => count($headings->sections) >= self::CONTENTS_FROM ? array_values($headings->sections) : [],
            'content' => ArticleBody::animated($headings->mark($content)),
            'cards' => [],
        ];
    }
}
