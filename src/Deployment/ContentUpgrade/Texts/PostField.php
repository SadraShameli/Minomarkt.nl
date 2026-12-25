<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

enum PostField: string
{
    case Title = 'post_title';
    case Excerpt = 'post_excerpt';
    case Content = 'post_content';

    public function of(\WP_Post $post): string
    {
        return match ($this) {
            self::Title => $post->post_title,
            self::Excerpt => $post->post_excerpt,
            self::Content => $post->post_content,
        };
    }

    /**
     * @return array{post_title?: string, post_excerpt?: string, post_content?: string}
     */
    public function with(string $text): array
    {
        return match ($this) {
            self::Title => ['post_title' => $text],
            self::Excerpt => ['post_excerpt' => $text],
            self::Content => ['post_content' => $text],
        };
    }
}
