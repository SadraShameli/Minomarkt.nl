<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Bundle\BundleHub;
use App\ThirdParty\Facet\BundleFacet;

final class BundleArchiveContext
{
    private const string FOCAL_CENTER = '50';

    private const string OVERLAY_COLOR = 'var(--color-primary-950)';

    /**
     * @return array{hero: array<string, mixed>, title: string, intro: string, layout: array<string, string>, facets: array{search: string, category: string, count: string, template: string}}
     */
    public static function build(): array
    {
        $shop = get_post(wc_get_page_id('shop'));
        $imageId = $shop instanceof \WP_Post ? HeroBlockImage::firstIn($shop->post_content) : 0;

        return [
            'hero' => [
                'fields' => [
                    'title' => BundleHub::heading(),
                    'media_type' => false,
                    'image_desktop' => ['id' => $imageId > 0 ? $imageId : HomepageHero::imageId(), 'top' => self::FOCAL_CENTER, 'left' => self::FOCAL_CENTER],
                    'overlay_type' => 'custom',
                    'overlay_color' => self::OVERLAY_COLOR,
                ],
                'blockLayout' => null,
                HeroSearch::CONTEXT_KEY => HeroSearch::SHOWN_BY_DEFAULT,
            ],
            'title' => BundleHub::documentTitle(),
            'intro' => BundleHub::intro(),
            'layout' => BlockSpacing::VERTICAL,
            'facets' => [
                'search' => BundleFacet::Search->value,
                'category' => BundleFacet::Category->value,
                'count' => BundleFacet::Count->value,
                'template' => BundleFacet::TEMPLATE,
            ],
        ];
    }
}
