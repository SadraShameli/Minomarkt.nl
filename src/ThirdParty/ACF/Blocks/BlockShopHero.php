<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Pages\MenuPhotos;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Reusable\ReusableFields;

final class BlockShopHero extends BaseBlock
{
    public const string FIELD_IMAGE = 'image';

    public static string $blockName = 'shop-hero';

    public static ?string $heroImageField = self::FIELD_IMAGE;

    public static string $blockTitle = 'Shop Hero';

    public static string $blockIcon = 'store';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('eyebrow', ['label' => 'Regel boven de titel', 'instructions' => 'Klein regeltje boven de titel.'])
            ->addText('title', ['label' => 'Titel', 'instructions' => 'De grote kop bovenaan de pagina.', 'required' => true])
            ->addTextarea('description', ['label' => 'Tekst', 'instructions' => 'Staat onder de titel. Leeg: er staat geen tekst.', 'rows' => 3])
            ->addFields(ReusableFields::image(fieldLabel: 'Foto', args: ['instructions' => 'Staat naast de titel.', 'required' => true]))
            ->addRelationship(MenuPhotos::FIELD, [
                'label' => 'Gerechten in de opening',
                'instructions' => 'De foto\'s van deze drie gerechten staan bovenaan de pagina, de eerste het grootst. Sleep ze in de gewenste volgorde. Kies je er minder dan drie, dan vult de site aan met Mino King Kebab Special, Kalfsdöner en Mino burger speciaal.',
                'post_type' => [PostType::Product->value],
                'post_status' => [PostStatus::Publish->value],
                'filters' => ['search', 'taxonomy'],
                'elements' => ['featured_image'],
                'return_format' => 'id',
                'max' => MenuPhotos::Opening->places(),
            ])
            ->addRepeater('buttons', ['label' => 'Knoppen', 'instructions' => 'Staan onder de titel en de tekst.', 'min' => 1, 'max' => 2, 'layout' => 'block'])
            ->addFields(ReusableFields::button(fieldLabel: 'Knop'))
            ->endRepeater();
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
