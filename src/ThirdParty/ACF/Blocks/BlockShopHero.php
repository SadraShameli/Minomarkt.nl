<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Reusable\ReusableFields;

final class BlockShopHero extends BaseBlock
{
    private const string FIELD_COMPACT = 'compact';

    public const string FIELD_IMAGE = 'image';

    public static string $blockName = 'shop-hero';

    public static ?string $heroImageField = self::FIELD_IMAGE;

    public static string $blockTitle = 'Shop Hero';

    public static string $blockIcon = 'store';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('eyebrow', ['label' => 'Eyebrow'])
            ->addText('title', ['label' => 'Title', 'required' => true])
            ->addTextarea('description', ['label' => 'Description', 'rows' => 3])
            ->addFields(ReusableFields::image(args: ['required' => true]))
            ->addRepeater('buttons', ['label' => 'Buttons', 'min' => 1, 'max' => 2, 'layout' => 'block'])
            ->addFields(ReusableFields::button())
            ->endRepeater();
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
            ->addFields(ReusableFields::search())
        ;
    }
}
