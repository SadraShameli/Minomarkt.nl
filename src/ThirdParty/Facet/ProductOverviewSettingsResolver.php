<?php

declare(strict_types=1);

namespace App\ThirdParty\Facet;

final class ProductOverviewSettingsResolver
{
    private const BLOCK_NAME = 'acf/block-product-overview';

    private static ?ProductOverviewSettings $current = null;

    public static function remember(ProductOverviewSettings $settings): void
    {
        self::$current = $settings;
    }

    public static function current(): ProductOverviewSettings
    {
        return self::$current ??= self::fromRequestedPage();
    }

    private static function fromRequestedPage(): ProductOverviewSettings
    {
        $post = get_post(self::resolvePostIdFromUri(self::currentUri()));
        if (!$post instanceof \WP_Post) {
            return ProductOverviewSettings::defaults();
        }

        foreach (parse_blocks($post->post_content) as $block) {
            $data = $block['attrs']['data'] ?? null;
            if (($block['blockName'] ?? '') === self::BLOCK_NAME && is_array($data)) {
                return ProductOverviewSettings::fromBlockData($data);
            }
        }

        return ProductOverviewSettings::defaults();
    }

    private static function currentUri(): string
    {
        if (function_exists('FWP') && isset(FWP()->facet->http_params['uri'])) {
            return (string) FWP()->facet->http_params['uri'];
        }

        $uri = parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH);
        if ($uri === false) {
            return '';
        }

        return $uri ? trim((string) $uri, '/') : '';
    }

    private static function resolvePostIdFromUri(string $uri): int
    {
        $postId = url_to_postid(trailingslashit(home_url('/') . $uri));
        if ($postId > 0) {
            return $postId;
        }

        if (function_exists('wc_get_page_id')) {
            $shopId = (int) wc_get_page_id('shop');
            $shopPage = $shopId > 0 ? get_post($shopId) : null;
            if ($shopPage instanceof \WP_Post) {
                $shopPathRaw = parse_url((string) get_permalink($shopPage), PHP_URL_PATH);
                $shopPath = $shopPathRaw !== false ? trim((string) $shopPathRaw, '/') : '';
                if ($shopPath === $uri) {
                    return $shopId;
                }
            }
        }

        $frontId = (int) get_option('page_on_front');

        return $frontId > 0 ? $frontId : 0;
    }
}
