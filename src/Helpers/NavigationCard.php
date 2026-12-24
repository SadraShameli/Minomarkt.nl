<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\ACF\Blocks\MenuBook\MenuSectionLink;
use App\ThirdParty\Bundle\Bundle;
use Timber\Image;
use Timber\MenuItem;
use Timber\Timber;

final readonly class NavigationCard
{
    public function __construct(
        public string $link,
        public string $title,
        public string $description,
        public ?Image $image,
        public string $target = '',
        public bool $current = false,
    ) {
    }

    public static function fromMenuItem(MenuItem $item): self
    {
        return new self(
            link: (string) $item->link(),
            title: HtmlText::plain((string) $item->title()),
            description: trim(wp_strip_all_tags((string) $item->post_content)),
            image: NavigationImage::of($item),
            target: (string) $item->target(),
            current: (bool) $item->current,
        );
    }

    public static function fromMenuSection(MenuSectionLink $section, string $pageUrl): self
    {
        return new self(
            link: $pageUrl . '#' . $section->anchor,
            title: HtmlText::plain($section->name),
            description: sprintf(_n('%d keuze', '%d keuzes', $section->productCount, 'minomarkt'), $section->productCount),
            image: $section->imageId !== null ? Timber::get_image($section->imageId) : null,
        );
    }

    public static function fromCategory(\WP_Term $category, ?Image $photo): self
    {
        $link = get_term_link($category);

        return new self(
            link: is_string($link) ? $link : '',
            title: HtmlText::plain($category->name),
            description: '',
            image: $photo,
            current: get_queried_object_id() === $category->term_id && is_tax($category->taxonomy),
        );
    }

    public static function fromBundle(Bundle $bundle): self
    {
        return new self(
            link: (string) get_permalink($bundle->id),
            title: HtmlText::plain($bundle->title),
            description: $bundle->subtitle,
            image: $bundle->squareImage(),
            current: get_queried_object_id() === $bundle->id,
        );
    }
}
