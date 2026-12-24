<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;

final class BlockCounter extends BaseBlock
{
    public static string $blockName = 'counter';

    public static string $blockTitle = 'Counter';

    public static string $blockIcon = 'performance';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addRepeater('items', [
                'label' => 'Counter Items',
                'min' => 1,
                'layout' => 'table',
                'button_label' => 'Add Counter',
            ])
            ->addText('prefix', [
                'label' => 'Prefix',
            ])
            ->addNumber('number', [
                'label' => 'Number',
                'required' => true,
            ])
            ->addText('suffix', [
                'label' => 'Suffix',
            ])
            ->addText('text', [
                'label' => 'Text',
            ])
            ->addSelect('separator', [
                'label' => 'Thousand Separator',
                'choices' => [
                    '.' => 'Dot (.)',
                    ',' => 'Comma (,)',
                    ' ' => 'Space',
                ],
                'default_value' => ',',
            ])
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
