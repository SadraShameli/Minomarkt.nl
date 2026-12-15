<?php

declare(strict_types=1);

namespace App\Core\Cache;

use App\Core\Bootable;
use App\Product\ProductTaxonomy;
use App\ThirdParty\ACF\PostTypes\PostTypeOptionGroup;
use App\ThirdParty\ACF\PostTypes\PostTypeMenuDesign;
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
        add_action('save_post_' . PostTypeMenuDesign::$postTypeName, [$this, 'onPageSaved'], 20, 1);
        add_action('created_' . ProductTaxonomy::Category->value, [$this, 'onMenuSectionsChanged'], 20, 0);
        add_action('edited_' . ProductTaxonomy::Category->value, [$this, 'onMenuSectionsChanged'], 20, 0);
        add_action('delete_' . ProductTaxonomy::Category->value, [$this, 'onMenuSectionsChanged'], 20, 0);
        add_action('woocommerce_product_set_stock', [$this, 'onStockStatusChanged'], 20, 0);
        add_action('woocommerce_variation_set_stock', [$this, 'onStockStatusChanged'], 20, 0);
        add_action('woocommerce_after_product_object_save', [$this, 'onProductUpdated']);
        add_action('woocommerce_after_product_variation_object_save', [$this, 'onProductUpdated']);
        add_action('deleted_post', [$this, 'onDeleted'], 20, 2);
        add_action('set_object_terms', [$this, 'onTermsAssigned'], 20, 1);
        add_action('edited_term', [$this, 'onTermChanged'], 20, 3);
        add_action('delete_term', [$this, 'onTermChanged'], 20, 3);
        add_action('acf/save_post', [$this, 'afterFieldsSaved'], 30);
        add_action('woocommerce_scheduled_sales', [$this, 'onMenuSectionsChanged'], 30, 0);
        add_action('edit_attachment', [$this, 'onMenuSectionsChanged'], 20, 0);
        add_action('updated_option', [$this, 'onOptionChanged'], 20, 1);
    }

    public function onProductUpdated(\WC_Product $product): void
    {
        $this->onProductSaved($product->get_parent_id() ?: $product->get_id());
    }

    public function onDeleted(int $postId, \WP_Post $post): void
    {
        if ($post->post_type === PostTypeOptionGroup::$postTypeName) {
            $this->onOptionGroupSaved($postId);
        } elseif (in_array($post->post_type, ['product', 'product_variation', 'attachment', PostTypeMenuDesign::$postTypeName], true)) {
            $this->onMenuSectionsChanged();
        }
    }

    public function onTermsAssigned(int $objectId): void
    {
        if (get_post_type($objectId) === 'product') {
            $this->onMenuSectionsChanged();
        }
    }

    public function onTermChanged(int $termId, int $taxonomyId, string $taxonomy): void
    {
        if ($taxonomy !== ProductTaxonomy::Category->value && is_object_in_taxonomy('product', $taxonomy)) {
            $this->onMenuSectionsChanged();
        }
    }

    public function afterFieldsSaved(int|string $postId): void
    {
        if (!is_numeric($postId) || get_post_type((int) $postId) === PostTypeMenuDesign::$postTypeName) {
            $this->onMenuSectionsChanged();
        } elseif (get_post_type((int) $postId) === PostTypeOptionGroup::$postTypeName) {
            $this->onOptionGroupSaved((int) $postId);
        } elseif (get_post_type((int) $postId) === 'product') {
            $this->onProductSaved((int) $postId);
        }
    }

    public function onOptionChanged(string $name): void
    {
        if (str_starts_with($name, 'options_shopping_') || str_starts_with($name, 'options_pickup_')
            || str_starts_with($name, 'options_restaurant_') || str_starts_with($name, 'woocommerce_tax_')
            || in_array($name, ['blogname', 'woocommerce_currency', 'woocommerce_prices_include_tax'], true)) {
            EdgeCacheTag::MenuBook->purge();
        }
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
