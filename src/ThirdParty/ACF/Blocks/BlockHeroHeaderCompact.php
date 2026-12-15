<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Helpers\HeroSearch;
use App\Helpers\ProductArchiveContext;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Reusable\ReusableFields;
use Timber\Timber;

final class BlockHeroHeaderCompact extends BaseBlock
{
    public static string $blockName = 'hero-header-compact';

    public static ?string $heroImageField = 'image_desktop';

    public static string $blockTitle = 'Hero Header Compact';

    public static string $blockIcon = 'cover-image';

    protected function renderCallback(
        array $context,
        array $fields,
        array $block,
        string $content = '',
        bool $is_preview = true,
    ): void {
        $context['fields']['title'] = ProductArchiveContext::title() ?? $fields['title'] ?? '';
        $context[HeroSearch::CONTEXT_KEY] = HeroSearch::isShown($fields);
        $context['intro'] = ProductArchiveContext::intro();
        $desktop = $fields['image_desktop'] ?? null;
        if (empty($fields['image_mobile']) && is_array($desktop) && is_numeric($desktop['id'] ?? null)) {
            $context['mobileCrop'] = $this->mobileCrop((int) $desktop['id']);
        }

        Timber::render('blocks/hero-header-compact.twig', $context);
    }

    private function mobileCrop(int $attachmentId): ?string
    {
        $metadata = wp_get_attachment_metadata($attachmentId);
        if (!isset($metadata['width'], $metadata['height']) || $metadata['width'] < 2 * $metadata['height']) {
            return null;
        }

        $candidates = [];
        foreach ($metadata['sizes'] ?? [] as $size => $details) {
            $width = $details['width'];
            if ($width < 400 || $width !== $details['height']) {
                continue;
            }

            $source = wp_get_attachment_image_src($attachmentId, $size);
            if ($source && $source[3]) {
                $candidates[$width] = $source[0] . ' ' . $width . 'w';
            }
        }

        return $candidates === [] ? null : implode(', ', $candidates);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Title',
                'required' => 1,
            ])
            ->addTrueFalse('media_type', [
                'label' => 'Media type',
                'message' => '',
                'default_value' => 0,
                'ui_on_text' => 'Video',
                'ui_off_text' => 'Image',
                'ui' => 1,
            ])
            ->addFields(ReusableFields::imageFocusable('image_desktop', 'Image desktop', [
                'required' => 1,
                'conditional_logic' => [
                    [
                        [
                            'field' => 'media_type',
                            'operator' => '!=',
                            'value' => '1',
                        ],
                    ],
                ],
            ]))
            ->addFields(ReusableFields::image('image_mobile', 'Image mobile', [
                'required' => 0,
                'conditional_logic' => [
                    [
                        [
                            'field' => 'media_type',
                            'operator' => '!=',
                            'value' => '1',
                        ],
                    ],
                ],
            ]))
            ->addFile('video_desktop', [
                'label' => 'Video desktop',
                'return_format' => 'array',
                'required' => 1,
                'conditional_logic' => [
                    [
                        [
                            'field' => 'media_type',
                            'operator' => '==',
                            'value' => '1',
                        ],
                    ],
                ],
            ])
            ->addFile('video_mobile', [
                'label' => 'Video mobile',
                'return_format' => 'array',
                'required' => 0,
                'conditional_logic' => [
                    [
                        [
                            'field' => 'media_type',
                            'operator' => '==',
                            'value' => '1',
                        ],
                    ],
                ],
            ])
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addFields(ReusableFields::search())
            ->addFields(ReusableFields::bgColor())
            ->addSelect('overlay_type', [
                'label' => 'Overlay Type',
                'choices' => [
                    'default' => 'Default Primary Overlay',
                    'custom' => 'Custom Color Overlay',
                    'none' => 'No Overlay (Transparent)',
                ],
                'default_value' => 'default',
                'return_format' => 'value',
            ])
            ->addColorPicker('overlay_color', [
                'label' => 'Overlay Color',
                'default_value' => '#c3764e',
                'conditional_logic' => [
                    [
                        [
                            'field' => 'overlay_type',
                            'operator' => '==',
                            'value' => 'custom',
                        ],
                    ],
                ],
            ])
        ;
    }
}
