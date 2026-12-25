<?php

declare(strict_types=1);

namespace App\Core\Content;

final class PageText
{
    public static function write(\WP_Post $post, string $text): void
    {
        self::save($post, ['post_content' => $text]);
    }

    /**
     * @param array{post_title?: string, post_excerpt?: string, post_content?: string} $texts
     */
    public static function save(\WP_Post $post, array $texts): void
    {
        wp_save_post_revision($post->ID);
        kses_remove_filters();
        $result = wp_update_post(['ID' => $post->ID, ...wp_slash($texts)], true);
        kses_init();
        if (is_wp_error($result)) {
            throw new \RuntimeException($result->get_error_message());
        }
    }
}
