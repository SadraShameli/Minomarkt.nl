<?php

declare(strict_types=1);

namespace App\Search;

use App\Helpers\HtmlText;
use App\ServiceArea\AreaNarrative;
use App\ServiceArea\ServiceAreaDirectory;
use App\ThirdParty\ACF\PostTypes\PostTypeServiceArea;
use App\ThirdParty\Bundle\Bundle;

final class SearchSummary
{
    private const string SEO_DESCRIPTION_META = '_wds_metadesc';

    private const string ELLIPSIS = '…';

    public static function excerpt(\WP_Post $post, int $words, string $fallback): string
    {
        $summary = self::of($post);

        return wp_trim_words($summary !== '' ? $summary : $fallback, $words, self::ELLIPSIS);
    }

    public static function of(\WP_Post $post): string
    {
        $excerpt = HtmlText::plain($post->post_excerpt);
        if ($excerpt !== '') {
            return $excerpt;
        }

        $ownText = match ($post->post_type) {
            Bundle::POST_TYPE => self::bundleText($post),
            PostTypeServiceArea::$postTypeName => self::areaText($post),
            default => '',
        };

        return $ownText !== '' ? $ownText : HtmlText::plain((string) get_post_meta($post->ID, self::SEO_DESCRIPTION_META, true));
    }

    private static function bundleText(\WP_Post $post): string
    {
        $bundle = Bundle::find($post->ID);
        if ($bundle === null) {
            return '';
        }

        $description = HtmlText::plain($bundle->description);

        return $description !== '' ? $description : HtmlText::plain($bundle->subtitle);
    }

    private static function areaText(\WP_Post $post): string
    {
        $area = ServiceAreaDirectory::find($post->ID);

        return $area === null ? '' : (new AreaNarrative($area))->metaDescription();
    }
}
