<?php

declare(strict_types=1);

namespace App\Addresses;

use App\Core\Bootable;
use App\Core\Cache\EdgeCacheTag;
use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Product\ProductTaxonomy;

final class AddressKeeper implements Bootable
{
    private const string CUSTOM_LINK = 'custom';

    /** @var array<int, string> */
    private array $slugs = [];

    public function boot(): void
    {
        add_action('post_updated', [$this, 'onPostUpdated'], 10, 3);
        add_action('transition_post_status', [$this, 'onStatusChanged'], 10, 3);
        add_action('edit_terms', [$this, 'beforeTermChanges'], 10, 2);
        add_action('edited_' . ProductTaxonomy::Category->value, [$this, 'onCategoryChanged']);
        add_action('created_' . ProductTaxonomy::Category->value, [$this, 'onCategoryCreated']);
        add_action('template_redirect', [$this, 'redirect'], 1);
        add_filter('wp_setup_nav_menu_item', [$this, 'updateMenuLink']);
    }

    public function onPostUpdated(int $id, \WP_Post $after, \WP_Post $before): void
    {
        if ($after->post_type !== PostType::Page->value || $before->post_status !== PostStatus::Publish->value || $after->post_status !== PostStatus::Publish->value) {
            return;
        }

        $former = rawurldecode(get_page_uri($before) ?: '');
        $current = rawurldecode(get_page_uri($after) ?: '');
        if ($former === '' || $former === $current) {
            return;
        }

        FormerAddresses::Pages->remember($former, $current, $id);
        EdgeCacheTag::MenuNavigation->purge();
    }

    public function onStatusChanged(string $new, string $old, \WP_Post $post): void
    {
        if ($new === PostStatus::Publish->value && $old !== $new && is_post_type_viewable($post->post_type)) {
            FormerAddresses::Pages->release(SitePage::pathOf((string) get_permalink($post)));
        }
    }

    public function beforeTermChanges(int $termId, string $taxonomy): void
    {
        $term = $taxonomy === ProductTaxonomy::Category->value ? get_term($termId, $taxonomy) : null;
        if ($term instanceof \WP_Term) {
            $this->slugs[$termId] = $term->slug;
        }
    }

    public function onCategoryChanged(int $termId): void
    {
        $term = get_term($termId, ProductTaxonomy::Category->value);
        $former = $this->slugs[$termId] ?? '';
        if ($term instanceof \WP_Term && $former !== '' && $former !== $term->slug) {
            FormerAddresses::Categories->remember($former, $term->slug, $termId);
        }
    }

    public function onCategoryCreated(int $termId): void
    {
        $term = get_term($termId, ProductTaxonomy::Category->value);
        if ($term instanceof \WP_Term) {
            FormerAddresses::Categories->release($term->slug);
        }
    }

    public function redirect(): void
    {
        if (!is_404()) {
            return;
        }

        $requested = home_url((string) ($_SERVER['REQUEST_URI'] ?? '/'));
        $current = CurrentAddress::of($requested);
        if ($current !== $requested) {
            wp_safe_redirect($current, 301);
            exit;
        }
    }

    public function updateMenuLink(mixed $item): mixed
    {
        if (is_object($item) && ($item->type ?? null) === self::CUSTOM_LINK && is_string($item->url ?? null)) {
            $item->url = CurrentAddress::of($item->url);
        }

        return $item;
    }
}
