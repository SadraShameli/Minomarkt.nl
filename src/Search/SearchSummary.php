<?php

declare(strict_types=1);

namespace App\Search;

use App\Helpers\HtmlText;
use App\ThirdParty\Bundle\Bundle;

final class SearchSummary
{
    private const string SEO_DESCRIPTION_META = '_wds_metadesc';

    private const string ELLIPSIS = '…';

    public static function excerpt(\WP_Post $post, int $words, string $fallback): string
    {
        $summary = self::of($post);

        return $summary !== '' ? $summary : wp_trim_words($fallback, $words, self::ELLIPSIS);
    }

    public static function of(\WP_Post $post): string
    {
        $excerpt = HtmlText::plain($post->post_excerpt);
        if ($excerpt !== '') {
            return $excerpt;
        }

        $ownText = match ($post->post_type) {
            Bundle::POST_TYPE => self::bundleText($post),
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
}
