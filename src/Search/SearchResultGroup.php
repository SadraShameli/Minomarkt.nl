<?php

declare(strict_types=1);

namespace App\Search;

use App\Core\Content\PostType;
use App\ThirdParty\ACF\PostTypes\PostTypeKnowledgeBase;
use App\ThirdParty\Bundle\Bundle;

enum SearchResultGroup: string
{
    case Products = 'products';
    case Bundles = 'bundles';
    case Articles = 'articles';
    case Pages = 'pages';

    public static function forPost(\WP_Post $post): self
    {
        return match ($post->post_type) {
            PostType::Product->value => self::Products,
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
            self::Products => PostType::Product->value,
            self::Bundles => Bundle::POST_TYPE,
            self::Articles => PostTypeKnowledgeBase::$postTypeName,
            self::Pages => PostType::Page->value,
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
