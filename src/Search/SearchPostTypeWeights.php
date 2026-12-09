<?php

declare(strict_types=1);

namespace App\Search;

use App\Product\ProductOrder;
use App\ThirdParty\ACF\PostTypes\PostTypeBundle;
use App\ThirdParty\ACF\PostTypes\PostTypeKnowledgeBase;
use App\ThirdParty\ACF\PostTypes\PostTypeServiceArea;

final class SearchPostTypeWeights
{
    private const string PAGE_POST_TYPE = 'page';

    private const float DEFAULT_WEIGHT = 1.0;

    private const float PRODUCT_WEIGHT = 2.0;

    private const float BUNDLE_WEIGHT = 2.0;

    private const float KNOWLEDGE_BASE_WEIGHT = 1.5;

    private const float PAGE_WEIGHT = 1.0;

    private const float SERVICE_AREA_WEIGHT = 0.3;

    /**
     * @return array<string, float>
     */
    public static function all(): array
    {
        return [
            ProductOrder::POST_TYPE => self::PRODUCT_WEIGHT,
            self::PAGE_POST_TYPE => self::PAGE_WEIGHT,
            PostTypeBundle::$postTypeName => self::BUNDLE_WEIGHT,
            PostTypeKnowledgeBase::$postTypeName => self::KNOWLEDGE_BASE_WEIGHT,
            PostTypeServiceArea::$postTypeName => self::SERVICE_AREA_WEIGHT,
        ];
    }

    public static function for(string $postType): float
    {
        return self::all()[$postType] ?? self::DEFAULT_WEIGHT;
    }
}
