<?php

declare(strict_types=1);

namespace App\Core\Content;

final class PageText
{
    public static function write(\WP_Post $post, string $text): void
    {
        wp_save_post_revision($post->ID);
        kses_remove_filters();
        $result = wp_update_post(['ID' => $post->ID, 'post_content' => wp_slash($text)], true);
        kses_init();
        if (is_wp_error($result)) {
            throw new \RuntimeException($result->get_error_message());
        }
    }
}
