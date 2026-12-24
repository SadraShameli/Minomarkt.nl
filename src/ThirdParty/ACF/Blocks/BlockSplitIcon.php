<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Pages\PageItem;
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
                'label' => 'Titel',
                'instructions' => 'De kop boven deze onderdelen.',
                'required' => true,
            ])
            ->addRepeater('icons', [
                'label' => 'Onderdelen',
                'instructions' => 'Staan onder de kop, in deze volgorde.',
                'min' => 1,
                'max' => 3,
                'layout' => 'block',
            ])
            ->addFields(ReusableFields::icon(fieldLabel: 'Tekening', args: [
                'instructions' => 'Bepaalt welke tekening erbij staat.',
            ]))
            ->addText('title', [
                'label' => 'Titel',
                'instructions' => 'De naam van dit onderdeel.',
                'required' => true,
            ])
            ->addFields(ReusableFields::wysiwyg(fieldLabel: 'Tekst', args: [
                'instructions' => 'Staat onder de naam.',
                'required' => true,
            ]))
            ->addFields(ReusableFields::image(PageItem::PHOTO, 'Foto', [
                'instructions' => 'De grote foto van deze afdeling. Leeg: de site toont zelf de foto van de schappen of van de slager, en bij het pakketpunt de tekening met de logo\'s.',
            ]))
            ->addFields(ReusableFields::button(fieldLabel: 'Link', instructions: 'Staat onder de tekst. Leeg: er staat geen link.'))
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
