<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

use App\Core\Bootable;

final class FreshCartPages implements Bootable
{
    public function boot(): void
    {
        add_filter('wp_speculation_rules_href_exclude_paths', $this->excludeCartPages(...));
    }

    /**
     * @return list<string>
     */
    public static function addresses(): array
    {
        return function_exists('wc_get_cart_url') ? [wc_get_cart_url(), wc_get_checkout_url()] : [];
    }

    /**
     * @param array<string> $paths
     * @return list<string>
     */
    private function excludeCartPages(array $paths): array
    {
        $pages = array_map(static fn (string $address): string => (string) wp_parse_url($address, PHP_URL_PATH) . '*', self::addresses());

        return [...array_values($paths), ...$pages];
    }
}
