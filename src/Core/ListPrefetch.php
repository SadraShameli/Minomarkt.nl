<?php

declare(strict_types=1);

namespace App\Core;

use App\ThirdParty\Bundle\Bundle;

final class ListPrefetch implements Bootable
{
    public function boot(): void
    {
        add_filter('wp_speculation_rules_href_exclude_paths', $this->excludeLists(...));
    }

    /**
     * @param array<string> $paths
     * @return list<string>
     */
    private function excludeLists(array $paths): array
    {
        return [...array_values($paths), ...$this->paths()];
    }

    /**
     * @return list<string>
     */
    private function paths(): array
    {
        return match (true) {
            StorefrontPage::Catalogue->isPresent() => [
                self::path(wc_get_page_permalink('shop')),
                '/' . wc_get_permalink_structure()['category_rewrite_slug'] . '/*',
            ],
            StorefrontPage::Bundles->isPresent() => [self::path((string) get_post_type_archive_link(Bundle::POST_TYPE))],
            StorefrontPage::KnowledgeBase->isPresent(), StorefrontPage::Menu->isPresent() => [self::path((string) get_permalink())],
            default => [],
        };
    }

    private static function path(string $address): string
    {
        return (string) wp_parse_url($address, PHP_URL_PATH);
    }
}
