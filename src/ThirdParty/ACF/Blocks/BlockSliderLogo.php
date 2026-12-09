<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\PostTypes\PostTypeLogo;
use Timber\Timber;

final class BlockSliderLogo extends BaseBlock
{
    public static string $blockName = 'slider-logo';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Logo Slider';

    public static string $blockIcon = 'slides';

    protected function renderCallback(
        array $context,
        array $fields,
        array $block,
        string $content = '',
        bool $is_preview = true,
    ): void {
        if (empty($fields['selected_logos'])) {
            $args = [
                'post_type' => PostTypeLogo::$postTypeName,
                'posts_per_page' => -1,
                'post_status' => 'publish',
                'orderby' => 'menu_order',
                'order' => 'ASC',
            ];

            $logos = get_posts($args);
        } else {
            $logos = array_map(static function ($logoId): ?\WP_Post {
                return get_post($logoId);
            }, $fields['selected_logos']);
        }

        if (empty($logos)) {
            return;
        }

        $context['fields']['items'] = array_map(static function ($logo): array {
            if (!$logo) {
                return [
                    'image' => null,
                    'link' => null,
                ];
            }

            return [
                'image' => get_field('image', $logo->ID),
                'link' => get_field('link', $logo->ID),
            ];
        }, $logos);

        $context['show_nav_buttons'] = $fields['show_nav_buttons'] ?? true;

        Timber::render('blocks/slider-logo.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addRelationship('selected_logos', [
                'label' => 'Select Logos',
                'post_type' => PostTypeLogo::$postTypeName,
                'filters' => ['search'],
                'elements' => ['featured_image'],
                'return_format' => 'id',
            ])
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addTrueFalse('show_nav_buttons', [
                'label' => 'Show Navigation Buttons',
                'default_value' => true,
                'ui' => true,
            ])
        ;
    }
}
