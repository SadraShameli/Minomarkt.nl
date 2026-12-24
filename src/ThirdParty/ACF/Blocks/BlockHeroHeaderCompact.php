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
                'label' => 'Titel',
                'instructions' => 'De grote kop bovenaan de pagina.',
                'required' => 1,
            ])
            ->addFields(ReusableFields::imageFocusable('image_desktop', 'Foto', [
                'instructions' => 'Staat niet op de pagina zelf. Het is het plaatje van deze pagina in de zoekfunctie van de site.',
                'required' => 1,
            ]))
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
