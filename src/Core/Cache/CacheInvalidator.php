<?php

declare(strict_types=1);

namespace App\Core\Cache;

use App\Core\Bootable;
use App\Core\Config\Section\BundleHubOptions;
use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Product\CategoryField;
use App\ThirdParty\ACF\Blocks\BlockMenuBook;
use App\Product\Product;
use App\Product\ProductTaxonomy;
use App\Shop\PriceSetting;
use App\ThirdParty\ACF\PostTypes\PostTypeOptionGroup;
use App\ThirdParty\ACF\PostTypes\PostTypeMenuDesign;
use App\ThirdParty\ACF\PostTypes\PostTypePickupClosure;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleMemory;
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
        add_action('save_post_' . PostTypePickupClosure::$postTypeName, [$this, 'onPickupDaysChanged'], 20, 0);
        add_action('created_' . ProductTaxonomy::Category->value, [$this, 'onMenuSectionsChanged'], 20, 0);
        add_action('edited_' . ProductTaxonomy::Category->value, [$this, 'onMenuSectionsChanged'], 20, 0);
        add_action('delete_' . ProductTaxonomy::Category->value, [$this, 'onMenuSectionsChanged'], 20, 0);
        add_action('woocommerce_product_set_stock', [$this, 'onStockStatusChanged'], 20, 0);
        add_action('woocommerce_variation_set_stock', [$this, 'onStockStatusChanged'], 20, 0);
        add_action('woocommerce_product_object_updated_props', [$this, 'onProductUpdated'], 20, 2);
        add_action('deleted_post', [$this, 'onDeleted'], 20, 2);
        add_action('set_object_terms', [$this, 'onTermsAssigned'], 20, 6);
        add_action('transition_post_status', [$this, 'onStatusTransition'], 20, 3);
        add_action('post_updated', [$this, 'onPostUpdated'], 20, 3);
        foreach (['added_post_meta', 'updated_post_meta', 'deleted_post_meta'] as $hook) {
            add_action($hook, [$this, 'onCardMetaChanged'], 20, 3);
        }
        foreach (['added_term_meta', 'updated_term_meta', 'deleted_term_meta'] as $hook) {
            add_action($hook, [$this, 'onCategoryMetaChanged'], 20, 3);
        }
        add_action('edited_term', [$this, 'onTermChanged'], 20, 3);
        add_action('delete_term', [$this, 'onTermChanged'], 20, 3);
        add_action('acf/save_post', [$this, 'afterFieldsSaved'], 30);
        add_action('woocommerce_scheduled_sales', [$this, 'onMenuSectionsChanged'], 30, 0);
        add_action('edit_attachment', [$this, 'onMenuSectionsChanged'], 20, 0);
        foreach (['added_option', 'updated_option', 'deleted_option'] as $hook) {
            add_action($hook, [$this, 'onOptionChanged'], 20, 1);
        }
        foreach (['woocommerce_tax_rate_added', 'woocommerce_tax_rate_updated', 'woocommerce_tax_rate_deleted'] as $hook) {
            add_action($hook, [$this, 'onPricesChanged'], 20, 0);
        }
        add_action('PTO/order_update_complete', [$this, 'onOrderDragged'], 20, 0);
    }

    /** @param list<string> $properties */
    public function onProductUpdated(\WC_Product $product, array $properties): void
    {
        if (array_diff($properties, ['total_sales']) !== []) {
            $this->onProductSaved($product->get_parent_id() ?: $product->get_id());
        }
    }

    public function onDeleted(int $postId, \WP_Post $post): void
    {
        if ($post->post_type === PostType::Page->value && has_block(BlockMenuBook::blockTypeName(), $post)) {
            $this->onMenuSectionsChanged();
        } elseif ($post->post_type === PostTypePickupClosure::$postTypeName) {
            $this->onPickupDaysChanged();
        } elseif ($post->post_type === PostTypeOptionGroup::$postTypeName) {
            $this->onOptionGroupSaved($postId);
        } elseif ($post->post_type === Bundle::POST_TYPE) {
            $this->onBundleSaved($postId);
        } elseif (in_array($post->post_type, [PostType::Product->value, PostType::ProductVariation->value, PostType::Attachment->value, PostTypeMenuDesign::$postTypeName], true)) {
            $this->onMenuSectionsChanged();
        }
    }

    public function onStatusTransition(string $new, string $old, \WP_Post $post): void
    {
        if ($post->post_type === PostType::Product->value && $old !== $new && ($old === PostStatus::Publish->value || $new === PostStatus::Publish->value)) {
            $this->invalidateMenuNavigation();
        }
    }

    public function onPostUpdated(int $id, \WP_Post $after, \WP_Post $before): void
    {
        if ($before->post_type === PostType::Page->value && has_block(BlockMenuBook::blockTypeName(), $before)
            && !has_block(BlockMenuBook::blockTypeName(), $after)) {
            $this->onMenuSectionsChanged();
        }
        if ($after->post_type === PostType::Product->value && $after->menu_order !== $before->menu_order) {
            $this->invalidateMenuNavigation();
        }
    }

    /** @param int|list<int> $metaIds */
    public function onCardMetaChanged(int|array $metaIds, int $postId, string $key): void
    {
        if (get_post_type($postId) === Bundle::POST_TYPE && !str_starts_with($key, '_edit_')) {
            $this->onBundleSaved($postId);

            return;
        }
        $navigation = in_array($key, ['_thumbnail_id', Product::FIELD_PREORDER_PICKUP_DATE], true);
        if (!$navigation && !str_starts_with($key, Product::FIELD_OPTION_GROUP_BINDINGS)
            && !in_array($key, ['_price', '_regular_price', '_sale_price', '_sale_price_dates_from', '_sale_price_dates_to', '_stock_status', '_tax_class', '_tax_status', Product::FIELD_DEPOSIT_CLASS, Product::FIELD_PREORDER_ORDER_UNTIL], true)) {
            return;
        }
        if (get_post_type($postId) === PostType::Product->value) {
            if ($navigation) {
                $this->invalidateMenuNavigation();
            }
            $this->onProductSaved($postId);
        }
    }

    /** @param int|list<int> $metaIds */
    public function onCategoryMetaChanged(int|array $metaIds, int $termId, string $key): void
    {
        if (in_array($key, ['order', 'thumbnail_id', 'is_tall', ...array_column(CategoryField::cases(), 'value')], true) && get_term($termId, ProductTaxonomy::Category->value) instanceof \WP_Term) {
            $this->onMenuSectionsChanged();
        }
    }

    /**
     * @param array<int, int|string> $terms
     * @param array<int, int|string> $termIds
     * @param array<int, int|string> $previousIds
     */
    public function onTermsAssigned(int $objectId, array $terms, array $termIds, string $taxonomy, bool $append, array $previousIds): void
    {
        if (get_post_type($objectId) !== PostType::Product->value || ProductTaxonomy::tryFrom($taxonomy) === null) {
            return;
        }
        if ($taxonomy === ProductTaxonomy::Category->value && ($append || array_diff($termIds, $previousIds) || array_diff($previousIds, $termIds))) {
            $this->invalidateMenuNavigation();
        }
        EdgeCacheTag::purgeProductOptions();
    }

    private static function forgetBundles(): void
    {
        StampedCache::expire(CacheGroup::Bundle);
        BundleMemory::forget();
    }

    private function invalidateMenuNavigation(): void
    {
        Cache::flushGroup(CacheGroup::MenuSections);
        StampedCache::expire(CacheGroup::CartExtras);
        EdgeCacheTag::MenuNavigation->purge();
    }

    public function onTermChanged(int $termId, int $taxonomyId, string $taxonomy): void
    {
        if ($taxonomy !== ProductTaxonomy::Category->value && is_object_in_taxonomy(PostType::Product->value, $taxonomy)) {
            $this->onMenuSectionsChanged();
        }
    }

    public function afterFieldsSaved(int|string $postId): void
    {
        if (in_array($postId, ['option', 'options'], true)) {
            $this->onMenuSectionsChanged();
            $this->onPickupDaysChanged();
        } elseif (!is_numeric($postId)) {
            return;
        } elseif (get_post_type((int) $postId) === PostTypeMenuDesign::$postTypeName) {
            EdgeCacheTag::MenuBook->purge();
        } elseif (get_post_type((int) $postId) === PostTypeOptionGroup::$postTypeName) {
            $this->onOptionGroupSaved((int) $postId);
        } elseif (get_post_type((int) $postId) === PostType::Product->value) {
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
        if (str_starts_with($name, 'options_shopping_') || PriceSetting::tryFrom($name) !== null) {
            $this->onPricesChanged();
        }
        if (str_starts_with($name, 'options_' . BundleHubOptions::PREFIX)) {
            EdgeCacheTag::Bundles->purge();
        }
        if (str_starts_with($name, 'options_opening_times') || str_starts_with($name, 'options_pickup_')
            || in_array($name, ['timezone_string', 'gmt_offset'], true)) {
            $this->onPickupDaysChanged();
        }
    }

    public function onPricesChanged(): void
    {
        EdgeCacheTag::purgeProductOptions();
    }

    public function onOrderDragged(): void
    {
        self::forgetBundles();
        EdgeCacheTag::BundleNavigation->purge();
        $this->invalidateMenuNavigation();
        EdgeCacheTag::purgeProductOptions();
    }

    public function onPickupDaysChanged(): void
    {
        Cache::flushGroup(CacheGroup::PickupSlots);
        EdgeCacheTag::OpeningHours->purge();
    }

    public function onBundleSaved(int $postId): void
    {
        if ($this->isAutosave($postId)) {
            return;
        }

        self::forgetBundles();
        EdgeCacheTag::Bundles->purge();
        EdgeCacheTag::BundleNavigation->purge();
    }

    public function onPostTrashed(int $postId): void
    {
        if (get_post_type($postId) === Bundle::POST_TYPE) {
            $this->onBundleSaved($postId);
        }
    }

    public function onProductSaved(int $postId): void
    {
        if ($this->isAutosave($postId)) {
            return;
        }

        Cache::for(CacheGroup::OptionGroups)->delete(OptionGroupRegistry::cacheKey($postId));
        StampedCache::expire(CacheGroup::CartExtras);
        self::forgetBundles();
        EdgeCacheTag::purgeProductOptions();
    }

    public function onPageSaved(int $postId): void
    {
        if ($this->isAutosave($postId)) {
            return;
        }

        if (get_post_type($postId) === PostTypeMenuDesign::$postTypeName) {
            EdgeCacheTag::MenuBook->purge();
        } elseif (has_block(BlockMenuBook::blockTypeName(), $postId)) {
            $this->onMenuSectionsChanged();
        }
    }

    public function onMenuSectionsChanged(): void
    {
        $this->invalidateMenuNavigation();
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
    }

    private function isAutosave(int $postId): bool
    {
        return wp_is_post_autosave($postId) !== false || wp_is_post_revision($postId) !== false;
    }
}
