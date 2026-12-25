<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Core\Content\PageText;

enum TextPlace
{
    case Content;
    case BlockField;
    case SearchTitle;
    case SearchDescription;

    public function read(int $postId): string
    {
        $metaKey = $this->metaKey();
        if ($metaKey !== null) {
            $value = get_post_meta($postId, $metaKey, true);

            return is_string($value) ? $value : '';
        }

        return $postId > 0 ? get_post($postId)->post_content ?? '' : '';
    }

    public function write(int $postId, string $text): void
    {
        $metaKey = $this->metaKey();
        if ($metaKey !== null) {
            update_post_meta($postId, $metaKey, wp_slash($text));
        } else {
            $post = get_post($postId) ?? throw new \RuntimeException(sprintf('The post %d is missing.', $postId));
            PageText::write($post, $text);
        }

        if ($this->read($postId) !== $text) {
            throw new \RuntimeException(sprintf('The text of post %d was not saved.', $postId));
        }
    }

    public function stored(string $text): string
    {
        return $this === self::BlockField ? substr(serialize_block_attributes([$text]), 2, -2) : $text;
    }

    private function metaKey(): ?string
    {
        return match ($this) {
            self::Content, self::BlockField => null,
            self::SearchTitle => '_wds_title',
            self::SearchDescription => '_wds_metadesc',
        };
    }
}
