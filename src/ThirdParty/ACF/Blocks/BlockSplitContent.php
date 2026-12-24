<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Homepage\HomeFact;
use App\Pages\MenuPhotos;
use App\ThirdParty\ACF\Reusable\ReusableFields;
use App\ThirdParty\ACF\Base\BaseBlock;

final class BlockSplitContent extends BaseBlock
{
    private const int MAX_FACTS = 4;

    public static string $blockName = 'split-content';

    public static string $blockTitle = 'Split Content';

    public static string $blockIcon = 'columns';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Titel',
                'instructions' => 'De kop van dit deel van de pagina. Leeg: er staat geen kop.',
            ])
            ->addFields(ReusableFields::wysiwyg('description', 'Tekst', ['instructions' => 'Staat onder de titel. Leeg: er staat geen tekst.']))
            ->addFields(ReusableFields::button(fieldLabel: 'Knop', instructions: 'Staat onder de tekst. Leeg: er staat geen knop.'))
            ->addFields(ReusableFields::image(fieldLabel: 'Foto', args: ['instructions' => 'Staat naast de tekst.']))
            ->addRepeater(HomeFact::FIELD, [
                'label' => 'Korte weetjes',
                'instructions' => 'De rij met tekeningen onder de tekst. Sleep ze in de gewenste volgorde. Geen weetjes: de rij blijft weg.',
                'max' => self::MAX_FACTS,
                'layout' => 'block',
                'button_label' => 'Weetje toevoegen',
            ])
            ->addText(HomeFact::LABEL, [
                'label' => 'Woord',
                'instructions' => 'Eén of twee woorden bij de tekening.',
                'required' => true,
            ])
            ->addSelect(HomeFact::DRAWING, [
                'label' => 'Tekening',
                'instructions' => 'Staat boven of naast het woord.',
                'choices' => HomeFact::drawings(),
                'return_format' => 'value',
                'allow_null' => false,
                'required' => true,
            ])
            ->addText(HomeFact::DESCRIPTION, [
                'label' => 'Uitleg voor schermlezers',
                'instructions' => 'Niet zichtbaar. Wordt voorgelezen aan mensen die de pagina niet kunnen zien. Leeg: het woord zelf wordt voorgelezen.',
            ])
            ->endRepeater()
            ->addRelationship(MenuPhotos::FIELD, [
                'label' => 'Gerechten op de foto\'s',
                'instructions' => 'De foto\'s van deze twee gerechten staan naast de tekst. Kies je er minder dan twee, dan vult de site aan met Mino Steak Special en Chickenburger.',
                'post_type' => [PostType::Product->value],
                'post_status' => [PostStatus::Publish->value],
                'filters' => ['search', 'taxonomy'],
                'elements' => ['featured_image'],
                'return_format' => 'id',
                'max' => MenuPhotos::Order->places(),
            ])
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
