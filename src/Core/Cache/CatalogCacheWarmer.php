<?php

declare(strict_types=1);

namespace App\Core\Cache;

use App\Core\Bootable;
use App\Core\EnvironmentType;
use App\ServiceArea\ShopFacts;
use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Bundle\BundleHub;

final class CatalogCacheWarmer implements Bootable
{
    private const HOOK = 'mino_warm_catalog_cache';
    private const GROUP = 'mino_catalog_cache';
    private const DELAY_MINUTES = 10;
    private const PRODUCT_LIMIT = 5;
    private const BUNDLE_LIMIT = 2;
    private const REQUEST_TIMEOUT_SECONDS = 4;
    private const NAV_PAGE_OBJECT = 'page';
    private const BATCH_BUDGET_SECONDS = 20;
    private const DEPLOY_BUDGET_SECONDS = 480;
    private const DEPLOY_GAP_MICROSECONDS = 250_000;

    private bool $scheduled = false;

    public function boot(): void
    {
        add_action(self::HOOK, function (): void {
            $this->warm();
        });
        add_action('litespeed_purge', $this->afterPurge(...), PHP_INT_MAX);
    }

    public function afterPurge(mixed $tag): void
    {
        if ($this->scheduled || EnvironmentType::current() !== EnvironmentType::Production || !in_array($tag, [
            EdgeCacheTag::BuyForms->value,
            EdgeCacheTag::Bundles->value,
            EdgeCacheTag::MenuBook->value,
        ], true) || !did_action('action_scheduler_init')) {
            return;
        }

        $this->scheduled = true;
        $pending = as_get_scheduled_actions([
            'hook' => self::HOOK,
            'group' => self::GROUP,
            'status' => \ActionScheduler_Store::STATUS_PENDING,
            'per_page' => 1,
        ], 'ids');
        if ($pending === []) {
            as_schedule_single_action(time() + self::DELAY_MINUTES * MINUTE_IN_SECONDS, self::HOOK, [], self::GROUP);
        }
    }

    public function warm(): int
    {
        return $this->warmUrls([
            ...$this->landingUrls(),
            ...$this->productUrls(self::PRODUCT_LIMIT),
            ...$this->bundleUrls(self::BUNDLE_LIMIT),
        ], self::BATCH_BUDGET_SECONDS);
    }

    public function warmStorefront(): int
    {
        return $this->warmUrls([
            home_url('/'),
            ...$this->landingUrls(),
            ...$this->navigationPageUrls(),
            ...$this->productUrls(),
            ...$this->bundleUrls(),
        ], self::DEPLOY_BUDGET_SECONDS, self::DEPLOY_GAP_MICROSECONDS);
    }

    /** @param list<string> $urls */
    private function warmUrls(array $urls, int $budgetSeconds, int $gapMicroseconds = 0): int
    {
        $deadline = microtime(true) + $budgetSeconds;
        $warmed = 0;
        $attempted = 0;
        $homeHost = wp_parse_url(home_url('/'), PHP_URL_HOST);
        foreach (array_unique(array_filter($urls)) as $url) {
            if (microtime(true) >= $deadline) {
                error_log(sprintf('[Mino catalog preload] Stopped after %d requests at the time limit.', $attempted));
                break;
            }
            if (!is_string($homeHost) || wp_parse_url($url, PHP_URL_HOST) !== $homeHost || wp_parse_url($url, PHP_URL_QUERY) !== null) {
                continue;
            }

            if ($attempted > 0 && $gapMicroseconds > 0) {
                usleep($gapMicroseconds);
            }
            ++$attempted;
            $response = wp_safe_remote_get($url, [
                'redirection' => 0,
                'timeout' => self::REQUEST_TIMEOUT_SECONDS,
                'headers' => ['Accept' => 'text/html'],
            ]);
            if (is_wp_error($response) || (int) wp_remote_retrieve_response_code($response) !== 200) {
                $reason = is_wp_error($response) ? $response->get_error_code() : (string) wp_remote_retrieve_response_code($response);
                error_log(sprintf('[Mino catalog preload] %s: %s', $url, $reason));
                continue;
            }

            ++$warmed;
        }

        return $warmed;
    }

    /** @return list<string> */
    private function landingUrls(): array
    {
        return [ShopFacts::menuUrl(), ShopFacts::shopUrl(), BundleHub::url()];
    }

    /** @return list<string> */
    private function productUrls(?int $limit = null): array
    {
        $query = [
            'status' => 'publish',
            'visibility' => 'catalog',
            'orderby' => 'ID',
            'order' => 'ASC',
            'limit' => $limit ?? -1,
            'return' => 'ids',
        ];
        if ($limit !== null) {
            $query['stock_status'] = 'instock';
            $query['orderby'] = 'meta_value_num';
            $query['meta_key'] = 'total_sales';
            $query['order'] = 'DESC';
        }
        $products = wc_get_products($query);

        return is_array($products) ? $this->publicPermalinks(array_values(array_filter($products, 'is_int'))) : [];
    }

    /** @return list<string> */
    private function bundleUrls(?int $limit = null): array
    {
        $bundles = Bundle::published();
        $selected = $limit === null ? $bundles : array_slice($bundles, 0, $limit);

        return $this->publicPermalinks(array_map(static fn (Bundle $bundle): int => $bundle->id, $selected));
    }

    /** @return list<string> */
    private function navigationPageUrls(): array
    {
        $private = [wc_get_page_id('cart'), wc_get_page_id('checkout'), wc_get_page_id('myaccount')];
        $pages = [];
        foreach (array_unique(get_nav_menu_locations()) as $menuId) {
            foreach (wp_get_nav_menu_items($menuId) ?: [] as $item) {
                if ($item->object !== self::NAV_PAGE_OBJECT) {
                    continue;
                }
                $id = (int) $item->object_id;
                if (array_intersect($private, [$id, ...get_post_ancestors($id)]) === []) {
                    $pages[] = $id;
                }
            }
        }

        return $this->publicPermalinks(array_values(array_unique($pages)));
    }

    /**
     * @param list<int> $ids
     * @return list<string>
     */
    private function publicPermalinks(array $ids): array
    {
        $urls = [];
        foreach ($ids as $id) {
            if (get_post_status($id) === 'publish' && get_post_field('post_password', $id) === '') {
                $urls[] = (string) get_permalink($id);
            }
        }

        return $urls;
    }
}
