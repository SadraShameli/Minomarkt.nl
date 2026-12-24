<?php

declare(strict_types=1);

namespace App\Catalogue;

use App\Core\Bootable;
use App\ThirdParty\Seo\CataloguePagination;

final class CatalogueAddresses implements Bootable
{
    private const string WORDPRESS_PAGE = 'paged';

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'redirect'], 20);
    }

    public function redirect(): void
    {
        if (!CataloguePagination::applies() || is_feed() || is_preview()) {
            return;
        }

        $catalogue = Catalogue::requested();
        $asked = max((int) get_query_var(self::WORDPRESS_PAGE), CatalogueParameter::Page->requestedPage());
        $page = min($asked, $catalogue->shown->pages);
        $address = $catalogue->selection->address()->forPage($page);
        if (self::isRequested($address)) {
            return;
        }

        $others = array_diff_key(wp_unslash($_GET), array_column(CatalogueParameter::cases(), 'value', 'value'));
        wp_safe_redirect(add_query_arg(urlencode_deep($others), $address), $page === $asked ? 301 : 302);
        exit;
    }

    private static function isRequested(string $address): bool
    {
        $parameters = [];
        wp_parse_str((string) wp_parse_url($address, PHP_URL_QUERY), $parameters);

        return self::path($address) === self::path((string) ($_SERVER['REQUEST_URI'] ?? ''))
            && array_all(CatalogueParameter::cases(), static fn (CatalogueParameter $parameter): bool => $parameter->sent() === ($parameters[$parameter->value] ?? ''));
    }

    private static function path(string $url): string
    {
        return trim(rawurldecode((string) wp_parse_url($url, PHP_URL_PATH)), '/');
    }
}
