<?php

declare(strict_types=1);

namespace App\Schema;

use App\Core\StorefrontPage;
use App\Helpers\HtmlText;
use App\Pages\PageBlocks;
use App\Pages\PageOpening;
use App\ThirdParty\ACF\Blocks\BlockShopHero;
use App\ThirdParty\Bundle\Bundle;

final class BreadcrumbSchema
{
    /** @var list<array{name: string, url: string}> */
    private readonly array $crumbs;

    /**
     * @param array<int, array{name: string, url: string}> $crumbs
     */
    public function __construct(array $crumbs)
    {
        $this->crumbs = array_map(
            static fn (array $crumb): array => ['name' => HtmlText::plain($crumb['name']), 'url' => $crumb['url']],
            array_values($crumbs),
        );
    }

    /**
     * @return list<array{name: string, url: string}>
     */
    public function crumbs(): array
    {
        return $this->crumbs;
    }

    public static function forProduct(int $productId): self
    {
        $crumbs = [self::homeCrumb(), ...self::shopCrumbs()];

        $terms = wp_get_post_terms($productId, 'product_cat');
        if (!is_wp_error($terms) && $terms !== []) {
            $term = $terms[0];
            $termLink = get_term_link($term);
            if (is_string($termLink)) {
                $crumbs[] = ['name' => $term->name, 'url' => $termLink];
            }
        }

        $crumbs[] = [
            'name' => (string) get_the_title($productId),
            'url' => (string) get_permalink($productId),
        ];

        return new self($crumbs);
    }

    public static function forProductTerm(\WP_Term $term): self
    {
        $crumbs = [self::homeCrumb(), ...self::shopCrumbs()];
        foreach (array_reverse(get_ancestors($term->term_id, $term->taxonomy, 'taxonomy')) as $ancestorId) {
            $ancestor = get_term($ancestorId, $term->taxonomy);
            $link = $ancestor instanceof \WP_Term ? get_term_link($ancestor) : null;
            if ($ancestor instanceof \WP_Term && is_string($link)) {
                $crumbs[] = ['name' => $ancestor->name, 'url' => $link];
            }
        }
        $link = get_term_link($term);
        if (is_string($link)) {
            $crumbs[] = ['name' => $term->name, 'url' => $link];
        }

        return new self($crumbs);
    }

    public static function forPage(\WP_Post $page): self
    {
        $crumbs = [self::homeCrumb()];
        foreach (array_reverse(get_post_ancestors($page)) as $parentId) {
            $url = get_permalink($parentId);
            if (is_string($url)) {
                $crumbs[] = ['name' => get_the_title($parentId), 'url' => $url];
            }
        }
        $crumbs[] = ['name' => self::pageName($page), 'url' => (string) get_permalink($page)];

        return new self($crumbs);
    }

    private static function pageName(\WP_Post $page): string
    {
        return StorefrontPage::Welcome->isPresent()
            ? PageOpening::of(PageBlocks::of($page)->first(BlockShopHero::$blockName), $page)->title
            : get_the_title($page);
    }

    public static function forBundle(Bundle $bundle): self
    {
        $crumbs = [self::homeCrumb()];
        $archive = ArchiveCrumb::forPostType(Bundle::POST_TYPE);
        if ($archive !== null) {
            $crumbs[] = $archive->toArray();
        }
        foreach (array_reverse(get_post_ancestors($bundle->id)) as $parentId) {
            $url = get_permalink($parentId);
            if (is_string($url)) {
                $crumbs[] = ['name' => (string) get_the_title($parentId), 'url' => $url];
            }
        }
        $crumbs[] = ['name' => $bundle->title, 'url' => (string) get_permalink($bundle->id)];

        return new self($crumbs);
    }

    public static function forArchivedPost(\WP_Post $post): self
    {
        $crumbs = [self::homeCrumb()];
        $archive = ArchiveCrumb::forPostType($post->post_type);
        if ($archive !== null) {
            $crumbs[] = $archive->toArray();
        }
        $crumbs[] = ['name' => get_the_title($post), 'url' => (string) get_permalink($post)];

        return new self($crumbs);
    }

    public static function forArchive(?ArchiveCrumb $archive): ?self
    {
        return $archive === null ? null : new self([self::homeCrumb(), $archive->toArray()]);
    }

    /**
     * @return list<array{name: string, url: string}>
     */
    private static function shopCrumbs(): array
    {
        $shopId = function_exists('wc_get_page_id') ? wc_get_page_id('shop') : 0;
        $shopUrl = $shopId > 0 ? get_permalink($shopId) : false;

        return is_string($shopUrl) ? [['name' => get_the_title($shopId), 'url' => $shopUrl]] : [];
    }

    /**
     * @return array{name: string, url: string}
     */
    private static function homeCrumb(): array
    {
        return ['name' => (string) __('Home', 'minomarkt'), 'url' => (string) home_url('/')];
    }

    /**
     * @return array<string, mixed>|null
     */
    public function build(): ?array
    {
        if (count($this->crumbs) < 2) {
            return null;
        }

        $crumbs = $this->crumbs;
        $last = end($crumbs);
        $canonical = is_array($last) ? (string) $last['url'] : (string) home_url('/');

        $elements = [];
        $position = 1;
        foreach ($this->crumbs as $crumb) {
            $elements[] = [
                '@type' => 'ListItem',
                'position' => $position,
                'name' => $crumb['name'],
                'item' => $crumb['url'],
            ];
            ++$position;
        }

        return [
            '@type' => 'BreadcrumbList',
            '@id' => $canonical . '#breadcrumb',
            'itemListElement' => $elements,
        ];
    }
}
