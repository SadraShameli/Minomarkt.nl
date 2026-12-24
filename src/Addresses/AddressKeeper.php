<?php

declare(strict_types=1);

namespace App\Addresses;

use App\Core\Bootable;
use App\Core\Cache\EdgeCacheTag;
use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Product\ProductTaxonomy;
use App\ThirdParty\Redirection\RedirectionRules;

final class AddressKeeper implements Bootable
{
    private const string CUSTOM_LINK = 'custom';

    private const int MOVED = 301;

    /** @var array<int, string> */
    private array $slugs = [];

    public function boot(): void
    {
        add_action('post_updated', [$this, 'onPostUpdated'], 10, 3);
        add_action('transition_post_status', [$this, 'onStatusChanged'], 10, 3);
        add_action('edit_terms', [$this, 'beforeTermChanges'], 10, 2);
        add_action('edited_term', [$this, 'onTermChanged'], 10, 3);
        add_action('created_term', [$this, 'onTermCreated'], 10, 3);
        add_action('template_redirect', [$this, 'redirect'], 1);
        add_filter('wp_redirect', [$this, 'keepOutOfCaches'], PHP_INT_MAX, 2);
        add_filter('wp_setup_nav_menu_item', [$this, 'updateMenuLink']);
        add_filter('the_content', CurrentAddress::inText(...), PHP_INT_MAX);
        add_filter('acf_the_content', CurrentAddress::inText(...), PHP_INT_MAX);
    }

    public function onPostUpdated(int $id, \WP_Post $after, \WP_Post $before): void
    {
        if ($before->post_status !== PostStatus::Publish->value || !is_post_type_viewable($after->post_type)) {
            return;
        }

        $former = self::pathOf($before);
        $current = $after->post_status === PostStatus::Publish->value ? self::pathOf($after) : '';
        if ($former === '' || $former === $current) {
            return;
        }

        if ($current !== '') {
            RedirectionRules::releaseAddress((string) get_permalink($after));
        }
        if ($after->post_type === PostType::Page->value) {
            FormerAddresses::Pages->remember($former, $current, $id);
            EdgeCacheTag::MenuNavigation->purge();
        }
    }

    public function onStatusChanged(string $new, string $old, \WP_Post $post): void
    {
        if ($new !== PostStatus::Publish->value || $old === $new || !is_post_type_viewable($post->post_type)) {
            return;
        }

        $url = (string) get_permalink($post);
        FormerAddresses::Pages->release(SitePage::pathOf($url));
        RedirectionRules::releaseAddress($url);
        if ($post->post_type === PostType::Page->value) {
            EdgeCacheTag::MenuNavigation->purge();
        }
    }

    public function beforeTermChanges(int $termId, string $taxonomy): void
    {
        $term = is_taxonomy_viewable($taxonomy) ? get_term($termId, $taxonomy) : null;
        if ($term instanceof \WP_Term) {
            $this->slugs[$termId] = $term->slug;
        }
    }

    public function onTermChanged(int $termId, int $termTaxonomyId, string $taxonomy): void
    {
        $term = get_term($termId, $taxonomy);
        $former = $this->slugs[$termId] ?? '';
        if (!$term instanceof \WP_Term || $former === '' || $former === $term->slug) {
            return;
        }

        self::releaseTerm($term);
        if ($taxonomy === ProductTaxonomy::Category->value) {
            FormerAddresses::Categories->remember($former, $term->slug, $termId);
        }
    }

    public function onTermCreated(int $termId, int $termTaxonomyId, string $taxonomy): void
    {
        $term = is_taxonomy_viewable($taxonomy) ? get_term($termId, $taxonomy) : null;
        if (!$term instanceof \WP_Term) {
            return;
        }

        self::releaseTerm($term);
        if ($taxonomy === ProductTaxonomy::Category->value) {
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
            wp_safe_redirect($current, self::MOVED);
            exit;
        }
    }

    public function keepOutOfCaches(string $url, int $status): string
    {
        if ($status === self::MOVED && !headers_sent()) {
            nocache_headers();
            do_action('litespeed_control_set_nocache', 'mino address can change back');
        }

        return $url;
    }

    public function updateMenuLink(mixed $item): mixed
    {
        if (is_object($item) && ($item->type ?? null) === self::CUSTOM_LINK && is_string($item->url ?? null)) {
            $item->url = CurrentAddress::of($item->url);
        }

        return $item;
    }

    private static function pathOf(\WP_Post $post): string
    {
        return $post->post_type === PostType::Page->value ? rawurldecode(get_page_uri($post) ?: '') : SitePage::pathOf((string) get_permalink($post));
    }

    private static function releaseTerm(\WP_Term $term): void
    {
        $link = get_term_link($term);
        if (is_string($link)) {
            RedirectionRules::releaseAddress($link);
        }
    }
}
