<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;

final class MenuSectionIndex
{
    /**
     * @return list<MenuSectionLink>
     */
    public static function forPage(int $pageId): array
    {
        return Cache::for(CacheGroup::MenuSections, DAY_IN_SECONDS)
            ->remember('page_' . $pageId, static fn (): array => self::compute($pageId));
    }

    /**
     * @return list<MenuSectionLink>
     */
    private static function compute(int $pageId): array
    {
        $links = [];
        foreach ((new MenuBookCategoryFetcher())->sectionsForPage($pageId) as $section) {
            $link = MenuSectionLink::fromSection($section);
            if ($link !== null) {
                $links[] = $link;
            }
        }

        return $links;
    }
}
