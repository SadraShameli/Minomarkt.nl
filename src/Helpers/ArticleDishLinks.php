<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Content\PostStatus;
use App\Core\Content\PostType;

final class ArticleDishLinks
{
    private const string LIST_ITEM = '~<ol\b.*?</ol>(*SKIP)(*FAIL)|<li\b[^>]*>.*?</li>~su';

    private const string DISH_NAME = '~<a\b[^>]*>.*?</a>(*SKIP)(*FAIL)|(?<![\p{L}\d])(?:%s)(?![\p{L}\d]|[^<]*>)~isu';

    public static function addTo(string $content): string
    {
        if (preg_match(self::LIST_ITEM, $content) !== 1) {
            return $content;
        }

        $dishes = self::dishesByName();
        if ($dishes === []) {
            return $content;
        }

        $names = array_map(static fn (string $name): string => preg_quote($name, '~'), array_keys($dishes));
        $pattern = sprintf(self::DISH_NAME, implode('|', $names));
        $link = static fn (array $match): string => sprintf('<a href="%s">%s</a>', esc_url((string) get_permalink($dishes[mb_strtolower($match[0])])), $match[0]);

        return preg_replace_callback(
            self::LIST_ITEM,
            static fn (array $item): string => preg_replace_callback($pattern, $link, $item[0]) ?? $item[0],
            $content,
        ) ?? $content;
    }

    /**
     * @return array<string, \WP_Post>
     */
    private static function dishesByName(): array
    {
        $dishes = [];
        foreach (get_posts([
            'post_type' => PostType::Product->value,
            'post_status' => PostStatus::Publish->value,
            'posts_per_page' => -1,
            'update_post_meta_cache' => false,
        ]) as $dish) {
            $name = mb_strtolower(esc_html(HtmlText::plain($dish->post_title)));
            if (str_contains($name, ' ')) {
                $dishes[$name] = $dish;
            }
        }
        uksort($dishes, static fn (string $one, string $other): int => mb_strlen($other) <=> mb_strlen($one));

        return $dishes;
    }
}
