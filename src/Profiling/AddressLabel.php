<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class AddressLabel
{
    private const string UNRESOLVED = 'unresolved';

    public function __construct(private RestRoute $rest)
    {
    }

    public function of(RequestKind $kind): string
    {
        $address = match ($kind) {
            RequestKind::Page => self::page(),
            RequestKind::Admin => self::admin(),
            RequestKind::Ajax => self::ajax($_REQUEST['action'] ?? null, 'wp_ajax_', 'wp_ajax_nopriv_'),
            RequestKind::ShopAjax => self::ajax($_GET['wc-ajax'] ?? null, 'wc_ajax_', 'woocommerce_ajax_'),
            RequestKind::Rest => $this->rest->address(),
            RequestKind::Cli => self::command(),
            RequestKind::Login, RequestKind::Cron => '',
        };

        return $kind->value . ' /' . ltrim($address ?? self::UNRESOLVED, '/');
    }

    private static function page(): ?string
    {
        if (did_action('wp') === 0) {
            return null;
        }

        $object = get_queried_object();

        return match (true) {
            is_404() => '404',
            is_feed() => 'feed',
            is_search() => 'search',
            is_front_page() => '',
            $object instanceof \WP_Post && $object->post_type === 'page' => self::pageName($object),
            $object instanceof \WP_Post => $object->post_type . '/{name}',
            $object instanceof \WP_Term => $object->taxonomy . '/{name}',
            $object instanceof \WP_Post_Type => $object->name,
            default => null,
        };
    }

    private static function pageName(\WP_Post $page): string
    {
        $name = $page->post_status === 'publish' ? (string) get_page_uri($page) : 'page/{name}';
        $endpoint = function_exists('WC') ? WC()->query->get_current_endpoint() : '';

        return $endpoint !== '' ? $name . '/' . $endpoint : $name;
    }

    private static function admin(): string
    {
        $type = $GLOBALS['typenow'] ?? null;
        $page = $GLOBALS['plugin_page'] ?? null;
        $details = [
            is_string($type) && post_type_exists($type) ? $type : null,
            is_string($page) && isset($GLOBALS['_registered_pages'][get_plugin_page_hookname($page, get_admin_page_parent())]) ? $page : null,
        ];

        return implode('/', array_filter([RequestKind::script(), ...$details], is_string(...)));
    }

    private static function ajax(mixed $action, string ...$prefixes): ?string
    {
        return is_string($action) && array_any($prefixes, static fn (string $prefix): bool => has_action($prefix . $action)) ? $action : null;
    }

    private static function command(): ?string
    {
        $found = \WP_CLI::get_runner()->find_command_to_run(\WP_CLI::get_runner()->arguments);

        return is_array($found) ? implode(' ', $found[2]) : null;
    }
}
