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
                'label' => 'Cijfers',
                'instructions' => 'De cijfers in dit deel van de pagina, in deze volgorde.',
                'min' => 1,
                'layout' => 'block',
                'button_label' => 'Cijfer toevoegen',
            ])
            ->addText('prefix', [
                'label' => 'Voor het cijfer',
                'instructions' => 'Bijvoorbeeld een plusteken.',
            ])
            ->addNumber('number', [
                'label' => 'Cijfer',
                'instructions' => 'Gebruik een punt voor een halve, bijvoorbeeld 4.8.',
                'required' => true,
            ])
            ->addText('suffix', [
                'label' => 'Na het cijfer',
                'instructions' => 'Bijvoorbeeld: jaar.',
            ])
            ->addText('text', [
                'label' => 'Tekst',
                'instructions' => 'Staat achter het cijfer.',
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
