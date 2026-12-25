<?php

declare(strict_types=1);

namespace App\Search;

use App\Core\Cache\CacheGroup;
use App\Core\Cache\EdgeCacheTag;
use App\Core\Cache\StampedCache;
use App\Core\Config\OptionsRepository;
use App\Core\Content\PostStatus;
use App\Helpers\HtmlText;
use App\Shop\PriceSetting;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Woo\ProductOptions\ProductOptions;

final readonly class SearchPrices
{
    /**
     * @param array<int, string> $texts
     */
    private function __construct(private array $texts, private int $validUntil)
    {
    }

    /**
     * @return array<int, string>
     */
    public static function current(): array
    {
        EdgeCacheTag::ProductCatalogue->tag();
        EdgeCacheTag::Bundles->tag();
        $cache = StampedCache::open(CacheGroup::SearchField, HOUR_IN_SECONDS);
        $key = self::key();
        $stored = $cache->get($key);
        if (!$stored instanceof self || $stored->validUntil <= time()) {
            $stored = self::read(time());
            $cache->set($key, $stored);
        }

        return $stored->texts;
    }

    private static function key(): string
    {
        return (string) wp_json_encode([
            'prices-from',
            is_admin(),
            determine_locale(),
            wp_cache_get_last_changed('posts'),
            PriceSetting::current(),
            OptionsRepository::instance()->shopping()->depositMode()->value,
            \WC_Cache_Helper::get_cache_prefix('taxes'),
            \WC_Tax::get_tax_location(),
            WC()->customer?->is_vat_exempt() ?? false,
        ]);
    }

    private static function text(\WC_Product $product): string
    {
        $price = HtmlText::plain($product->get_price_html());

        return $price !== '' && ProductOptions::prices()->dependsOnChoice($product) ? sprintf(__('vanaf %s', 'minomarkt'), $price) : $price;
    }

    private static function read(int $now): self
    {
        $products = wc_get_products(['limit' => -1, 'status' => PostStatus::Publish->value, 'visibility' => 'search']);
        $texts = [];
        $validUntil = $now + HOUR_IN_SECONDS;
        foreach (is_array($products) ? $products : [] as $product) {
            $texts[$product->get_id()] = self::text($product);
            foreach ([$product->get_date_on_sale_from()?->getTimestamp(), $product->get_date_on_sale_to()?->getTimestamp()] as $change) {
                if ($change !== null && $change >= $now) {
                    $validUntil = min($validUntil, $change);
                }
            }
        }
        foreach (Bundle::published() as $bundle) {
            $texts[$bundle->id] = HtmlText::plain((string) wc_price($bundle->bundlePrice()));
        }

        return new self($texts, $validUntil);
    }
}
