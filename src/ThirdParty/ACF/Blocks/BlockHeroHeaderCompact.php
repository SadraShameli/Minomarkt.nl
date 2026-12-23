<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Reusable\ReusableFields;

final class BlockHeroHeaderCompact extends BaseBlock
{
    public static string $blockName = 'hero-header-compact';

    public static ?string $heroImageField = 'image_desktop';

    public static string $blockTitle = 'Hero Header Compact';

    public static string $blockIcon = 'cover-image';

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
