<?php

declare(strict_types=1);

namespace App\Customer;

use App\ThirdParty\ACF\PostTypes\PostTypeMarketingSuppression;

final class MarketingSuppressionList
{
    private const TITLE_HASH_LENGTH = 8;

    private const HASH_KEY_OPTION = 'mino_suppression_hash_key';

    /** @var array<string, bool> */
    private static array $cache = [];

    public static function contains(MarketingChannel $channel, string $address): bool
    {
        $hash = self::hash($channel, $address);
        if ($hash === null) {
            return false;
        }

        $slug = self::slug($channel, $hash);

        return self::$cache[$slug] ??= self::find($slug) !== null;
    }

    public static function add(MarketingChannel $channel, string $address): void
    {
        $hash = self::hash($channel, $address);
        if ($hash === null) {
            return;
        }

        $slug = self::slug($channel, $hash);
        if (self::find($slug) !== null) {
            self::$cache[$slug] = true;
            return;
        }

        $postId = wp_insert_post([
            'post_type' => PostTypeMarketingSuppression::$postTypeName,
            'post_status' => PostTypeMarketingSuppression::POST_STATUS,
            'post_author' => 0,
            'post_name' => $slug,
            'post_title' => sprintf('%s · %s', $channel->label(), substr($hash, 0, self::TITLE_HASH_LENGTH)),
        ], true);

        if ($postId instanceof \WP_Error) {
            throw new \RuntimeException(sprintf(
                'Could not save a %s marketing suppression: %s',
                $channel->value,
                $postId->get_error_message(),
            ));
        }

        $saved = false;
        try {
            $saved = update_field(PostTypeMarketingSuppression::FIELD_ADDRESS_HASH, $hash, $postId)
                && update_field(PostTypeMarketingSuppression::FIELD_CHANNEL, $channel->value, $postId);
        } finally {
            if (!$saved) {
                wp_delete_post($postId, true);
            }
        }

        if (!$saved) {
            throw new \RuntimeException(sprintf('Could not save the fields of %s marketing suppression %d.', $channel->value, $postId));
        }

        self::$cache[$slug] = true;
    }

    public static function remove(MarketingChannel $channel, string $address): bool
    {
        $hash = self::hash($channel, $address);
        if ($hash === null) {
            return false;
        }

        $slug = self::slug($channel, $hash);
        unset(self::$cache[$slug]);

        $postId = self::find($slug);

        return $postId !== null && wp_delete_post($postId, true) instanceof \WP_Post;
    }

    private static function hash(MarketingChannel $channel, string $address): ?string
    {
        $normalised = $channel->normalise($address);

        return $normalised === '' ? null : hash_hmac('sha256', $normalised, self::hashKey());
    }

    private static function hashKey(): string
    {
        $key = get_option(self::HASH_KEY_OPTION);
        if (is_string($key) && $key !== '') {
            return $key;
        }

        add_option(self::HASH_KEY_OPTION, bin2hex(random_bytes(32)), '', false);
        $key = get_option(self::HASH_KEY_OPTION);
        if (!is_string($key) || $key === '') {
            throw new \RuntimeException('Could not create the marketing suppression hash key.');
        }

        return $key;
    }

    private static function slug(MarketingChannel $channel, string $hash): string
    {
        return $hash . '-' . $channel->value;
    }

    private static function find(string $slug): ?int
    {
        $ids = get_posts([
            'post_type' => PostTypeMarketingSuppression::$postTypeName,
            'post_status' => PostTypeMarketingSuppression::POST_STATUS,
            'name' => $slug,
            'posts_per_page' => 1,
            'fields' => 'ids',
            'no_found_rows' => true,
            'cache_results' => false,
        ]);

        return $ids === [] ? null : (int) $ids[0];
    }
}
