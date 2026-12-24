<?php

declare(strict_types=1);

namespace App\Addresses;

use App\Core\Content\PostStatus;
use App\Product\ProductTaxonomy;

final class CurrentAddress
{
    private const string PAGE_NUMBER = '~/page/\d+$~';

    public static function of(string $url): string
    {
        $former = self::isLocal($url) ? (string) preg_replace(self::PAGE_NUMBER, '', SitePage::pathOf($url)) : '';
        $current = $former !== '' ? self::replacing($former) : null;
        if ($current === null) {
            return $url;
        }

        $query = (string) wp_parse_url($url, PHP_URL_QUERY);
        $fragment = (string) wp_parse_url($url, PHP_URL_FRAGMENT);

        return $current . ($query !== '' ? '?' . $query : '') . ($fragment !== '' ? '#' . $fragment : '');
    }

    public static function inText(string $html): string
    {
        if (!str_contains($html, 'href=') || !array_any(FormerAddresses::cases(), static fn (FormerAddresses $addresses): bool => $addresses->isUsed())) {
            return $html;
        }

        $links = new \WP_HTML_Tag_Processor($html);
        while ($links->next_tag('a')) {
            $url = $links->get_attribute('href');
            $current = is_string($url) ? self::of($url) : $url;
            if (is_string($current) && $current !== $url) {
                $links->set_attribute('href', $current);
            }
        }

        return $links->get_updated_html();
    }

    private static function replacing(string $path): ?string
    {
        $pageId = FormerAddresses::Pages->idOf($path);
        if ($pageId > 0) {
            return get_post_status($pageId) === PostStatus::Publish->value ? (string) get_permalink($pageId) : null;
        }

        $category = CategoryAddress::slugIn($path);
        $termId = $category !== '' ? FormerAddresses::Categories->idOf($category) : 0;
        $link = $termId > 0 ? get_term_link($termId, ProductTaxonomy::Category->value) : null;

        return is_string($link) ? $link : null;
    }

    private static function isLocal(string $url): bool
    {
        $host = wp_parse_url($url, PHP_URL_HOST);

        return $url !== '' && $url[0] !== '#' && ($host === null || $host === wp_parse_url(home_url(), PHP_URL_HOST));
    }
}
