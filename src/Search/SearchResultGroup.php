<?php

declare(strict_types=1);

namespace App\Search;

use App\Product\ProductOrder;
use App\ThirdParty\ACF\PostTypes\PostTypeKnowledgeBase;
use App\ThirdParty\Bundle\Bundle;

enum SearchResultGroup: string
{
    case Products = 'products';
    case Bundles = 'bundles';
    case Articles = 'articles';
    case Pages = 'pages';

    private const string PAGE_POST_TYPE = 'page';

    public static function forPost(\WP_Post $post): self
    {
        return match ($post->post_type) {
            ProductOrder::POST_TYPE => self::Products,
            Bundle::POST_TYPE => self::Bundles,
            PostTypeKnowledgeBase::$postTypeName => self::Articles,
            default => self::Pages,
        };
    }

    public static function forPostType(string $postType): ?self
    {
        return array_find(self::cases(), static fn (self $group): bool => $group->postType() === $postType);
    }

    public function postType(): string
    {
        return match ($this) {
            self::Products => ProductOrder::POST_TYPE,
            self::Bundles => Bundle::POST_TYPE,
            self::Articles => PostTypeKnowledgeBase::$postTypeName,
            self::Pages => self::PAGE_POST_TYPE,
        };
    }

    public function title(): string
    {
        return match ($this) {
            self::Products => __('Gerechten', 'minomarkt'),
            self::Bundles => __('Pakketten', 'minomarkt'),
            self::Articles => __('Kennisbank', 'minomarkt'),
            self::Pages => __('Pagina\'s', 'minomarkt'),
        };
    }
}
