<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\Cache\EdgeCacheTag;
use App\Core\WooContext;
use App\Core\ThemeRevision;

enum MenuFragment: string
{
    case Book = 'menu-book';
    case Board = 'menu-board';

    /**
     * @param array<string, mixed> $fields
     * @param callable(): string $compile
     */
    public function render(bool $preview, array $fields, callable $compile): string
    {
        if ($preview) {
            return $compile();
        }

        EdgeCacheTag::MenuBook->tag();
        $session = WooContext::session();
        if (is_admin() || is_preview() || is_customize_preview() || is_user_logged_in()
            || !is_singular() || wp_doing_ajax() || wp_is_serving_rest_request()
            || post_password_required() || ($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET'
            || ($session !== null && (!$session instanceof \WC_Session_Handler || $session->has_session()))) {
            return $compile();
        }

        $cache = Cache::for(CacheGroup::MenuHtml, 10 * MINUTE_IN_SECONDS);
        $generation = $cache->get('generation');
        if (!is_string($generation)) {
            $cache->add('generation', wp_generate_uuid4());
            $generation = $cache->get('generation');
        }
        if (!is_string($generation)) {
            return $compile();
        }

        $key = hash('sha256', serialize([
            $generation, $this->value, get_queried_object_id(), $fields, get_locale(), get_woocommerce_currency(),
            wc_get_price_decimals(), get_option('woocommerce_tax_display_shop'),
            WooContext::customer()?->get_taxable_address(), wp_date('Y-m-d'),
            ThemeRevision::current() ?? filemtime(get_stylesheet_directory() . '/views/blocks/' . $this->value . '.twig'),
        ]));

        return $cache->remember($key, $compile);
    }
}
