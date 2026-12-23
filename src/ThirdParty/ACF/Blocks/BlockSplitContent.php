<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Reusable\ReusableFields;
use App\ThirdParty\ACF\Base\BaseBlock;

final class BlockSplitContent extends BaseBlock
{
    private const string FIELD_COMPACT = 'compact';

    public static string $blockName = 'split-content';

    public static string $blockTitle = 'Split Content';

    public static string $blockIcon = 'columns';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Title',
            ])
            ->addFields(ReusableFields::wysiwyg('description'))
            ->addFields(ReusableFields::button())
            ->addFields(ReusableFields::image(args: [
                'conditional_logic' => [
                    [
                        [
                            'field' => 'media_type',
                            'operator' => '==',
                            'value' => 'image',
                        ],
                    ],
                ],
            ]))
            ->addText('video', [
                'label' => 'Video',
                'required' => true,
                'conditional_logic' => [
                    [
                        [
                            'field' => 'media_type',
                            'operator' => '==',
                            'value' => 'video',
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
            ->addTrueFalse(self::FIELD_COMPACT, [
                'label' => __('Compacte weergave', 'minomarkt'),
                'ui' => true,
                'default_value' => false,
            ])
            ->addTrueFalse('content_order', [
                'label' => 'Content Order',
                'ui' => true,
                'ui_on_text' => 'Left',
                'ui_off_text' => 'Right',
            ])
            ->addTrueFalse('media_inside', [
                'label' => 'Media Inside',
                'ui' => true,
            ])
            ->addSelect('media_type', [
                'label' => 'Media Type',
                'choices' => [
                    'image' => 'Image',
                    'video' => 'Video',
                ],
                'default_value' => 'image',
                'required' => true,
            ])
        ;
    }
}
