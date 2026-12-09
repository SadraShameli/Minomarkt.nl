<?php

declare(strict_types=1);

namespace App\Core\Cache;

use App\Core\Bootable;
use App\Product\ProductTaxonomy;
use App\ThirdParty\ACF\PostTypes\PostTypeOptionGroup;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Woo\ProductOptions\OptionGroupRegistry;

final class CacheInvalidator implements Bootable
{
    public function boot(): void
    {
        add_action('save_post_' . Bundle::POST_TYPE, [$this, 'onBundleSaved'], 20, 1);
        add_action('trashed_post', [$this, 'onPostTrashed'], 20, 1);
        add_action('save_post_product', [$this, 'onProductSaved'], 20, 1);
        add_action('save_post_' . PostTypeOptionGroup::$postTypeName, [$this, 'onOptionGroupSaved'], 20, 1);
        add_action('woocommerce_product_set_stock_status', [$this, 'onStockStatusChanged'], 20, 0);
        add_action('woocommerce_variation_set_stock_status', [$this, 'onStockStatusChanged'], 20, 0);
        add_action('save_post_page', [$this, 'onPageSaved'], 20, 1);
        add_action('created_' . ProductTaxonomy::Category->value, [$this, 'onMenuSectionsChanged'], 20, 0);
        add_action('edited_' . ProductTaxonomy::Category->value, [$this, 'onMenuSectionsChanged'], 20, 0);
        add_action('delete_' . ProductTaxonomy::Category->value, [$this, 'onMenuSectionsChanged'], 20, 0);
    }

    public function onBundleSaved(int $postId): void
    {
        if ($this->isAutosave($postId)) {
            return;
        }

        Cache::flushGroup(CacheGroup::Bundle);
        EdgeCacheTag::Bundles->purge();
    }

    public function onPostTrashed(int $postId): void
    {
        if (get_post_type($postId) === Bundle::POST_TYPE) {
            Cache::flushGroup(CacheGroup::Bundle);
            EdgeCacheTag::Bundles->purge();
        }
    }

    public function onProductSaved(int $postId): void
    {
        if ($this->isAutosave($postId)) {
            return;
        }

        Cache::for(CacheGroup::OptionGroups)->delete(OptionGroupRegistry::cacheKey($postId));
        Cache::flushGroup(CacheGroup::Bundle);
        Cache::flushGroup(CacheGroup::MenuSections);
        EdgeCacheTag::purgeProductOptions();
        EdgeCacheTag::Bundles->purge();
        EdgeCacheTag::ProductCatalogue->purge();
    }

    public function onPageSaved(int $postId): void
    {
        if ($this->isAutosave($postId)) {
            return;
        }

        $this->onMenuSectionsChanged();
    }

    public function onMenuSectionsChanged(): void
    {
        Cache::flushGroup(CacheGroup::MenuSections);
        EdgeCacheTag::MenuBook->purge();
    }

    public function onOptionGroupSaved(int $postId): void
    {
        if ($this->isAutosave($postId)) {
            return;
        }

        Cache::flushGroup(CacheGroup::OptionGroups);
        EdgeCacheTag::purgeProductOptions();
    }

    public function onStockStatusChanged(): void
    {
        EdgeCacheTag::purgeProductOptions();
        EdgeCacheTag::Bundles->purge();
    }

    private function isAutosave(int $postId): bool
    {
        return wp_is_post_autosave($postId) !== false || wp_is_post_revision($postId) !== false;
    }
}
