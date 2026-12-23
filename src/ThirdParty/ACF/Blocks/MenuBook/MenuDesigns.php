<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

use App\Core\Content\PostStatus;
use App\ThirdParty\ACF\PostTypes\PostTypeMenuDesign;

final class MenuDesigns
{
    /**
     * @return list<MenuDesign>
     */
    public static function published(): array
    {
        $posts = get_posts([
            'post_type' => PostTypeMenuDesign::$postTypeName,
            'post_status' => PostStatus::Publish->value,
            'orderby' => ['menu_order' => 'ASC', 'title' => 'ASC'],
            'numberposts' => -1,
            'suppress_filters' => false,
        ]);

        $designs = [];
        foreach ($posts as $post) {
            if (!$post instanceof \WP_Post) {
                continue;
            }
            $design = self::design($post);
            if ($design !== null) {
                $designs[] = $design;
            }
        }

        return $designs;
    }

    private static function design(\WP_Post $post): ?MenuDesign
    {
        $variant = get_field(PostTypeMenuDesign::FIELD_VARIANT, $post->ID);
        $kind = is_string($variant) ? MenuVariantKind::tryFrom($variant) : null;
        if ($kind === null) {
            error_log(sprintf('[Mino MenuBoard] Skipping menu design %d with unknown variant "%s"', $post->ID, is_string($variant) ? $variant : ''));

            return null;
        }

        $values = get_field($kind->value, $post->ID);

        return new MenuDesign(
            id: $post->ID,
            slug: $post->post_name,
            title: html_entity_decode(get_the_title($post), ENT_QUOTES | ENT_HTML5),
            kind: $kind,
            values: LayoutFields::payload($kind->fields(), is_array($values) ? $values : []),
        );
    }
}
