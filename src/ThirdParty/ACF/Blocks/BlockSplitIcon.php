<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Reusable\ReusableFields;
use App\ThirdParty\ACF\Base\BaseBlock;

final class BlockSplitIcon extends BaseBlock
{
    public static string $blockName = 'split-icon';

    public static string $blockTitle = 'Split Icon';

    public static string $blockIcon = 'columns';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Title',
                'required' => true,
            ])
            ->addRepeater('icons', [
                'label' => 'Icons',
                'min' => 1,
                'max' => 3,
            ])
            ->addFields(ReusableFields::icon(args: [
                'required' => true,
            ]))
            ->addText('title', [
                'label' => 'Title',
                'required' => true,
            ])
            ->addFields(ReusableFields::wysiwyg(args: [
                'required' => true,
            ]))
            ->addFields(ReusableFields::button())
            ->endRepeater()
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
