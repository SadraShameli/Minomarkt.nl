<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Reusable\ReusableFields;
use App\ThirdParty\ACF\Base\BaseBlock;

final class BlockImageGrid extends BaseBlock
{
    public static string $blockName = 'image-grid';

    public static string $blockTitle = 'Image Grid';

    public static string $blockIcon = 'grid-view';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Titel',
                'instructions' => 'De kop boven de foto\'s.',
            ])
            ->addTextarea('description', [
                'label' => 'Tekst',
                'instructions' => 'Staat onder de kop. Leeg: er staat geen tekst.',
            ])
            ->addRepeater('items', [
                'label' => 'Foto\'s met een link',
                'instructions' => 'Drie foto\'s, elk met een link.',
                'min' => 3,
                'max' => 3,
                'layout' => 'block',
                'button_label' => 'Foto toevoegen',
            ])
            ->addFields(ReusableFields::image(fieldLabel: 'Foto', args: [
                'instructions' => 'De foto zelf.',
                'required' => true,
            ]))
            ->addLink('link', [
                'label' => 'Link',
                'instructions' => 'Waar je heen gaat als je op de link klikt.',
                'required' => true,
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
