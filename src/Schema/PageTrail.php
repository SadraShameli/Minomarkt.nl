<?php

declare(strict_types=1);

namespace App\Schema;

use App\Core\Content\PostType;
use App\Pages\PageLink;
use App\Product\ProductTaxonomy;
use App\ThirdParty\ACF\PostTypes\PostTypeKnowledgeBase;
use App\ThirdParty\Bundle\Bundle;

final class PageTrail
{
    /**
     * @return list<PageLink>
     */
    public static function links(): array
    {
        $crumbs = self::schema()?->crumbs() ?? [];
        if (count($crumbs) < 2) {
            return [];
        }

        $current = array_pop($crumbs);
        $links = array_map(static fn (array $crumb): PageLink => new PageLink($crumb['name'], $crumb['url']), $crumbs);

        return count($links) > 1 ? $links : [...$links, new PageLink($current['name'], '')];
    }

    /**
     * @return list<PageLink>
     */
    public static function endingWith(string $title): array
    {
        return [...array_slice(self::links(), 0, -1), new PageLink($title, '')];
    }

    private static function schema(): ?BreadcrumbSchema
    {
        $object = get_queried_object();
        $bundle = is_singular(Bundle::POST_TYPE) ? Bundle::find((int) get_queried_object_id()) : null;

        return match (true) {
            is_front_page() => null,
            $bundle !== null => BreadcrumbSchema::forBundle($bundle),
            is_post_type_archive(Bundle::POST_TYPE) => BreadcrumbSchema::forArchive(ArchiveCrumb::forPostType(Bundle::POST_TYPE)),
            is_singular(PostType::Product->value) => BreadcrumbSchema::forProduct((int) get_queried_object_id()),
            $object instanceof \WP_Term => ProductTaxonomy::tryFrom($object->taxonomy) !== null
                ? BreadcrumbSchema::forProductTerm($object)
                : BreadcrumbSchema::forArchive(ArchiveCrumb::forTerm($object)),
            $object instanceof \WP_Post && is_singular(PostTypeKnowledgeBase::$postTypeName) => BreadcrumbSchema::forArchivedPost($object),
            $object instanceof \WP_Post => BreadcrumbSchema::forPage($object),
            default => null,
        };
    }
}
