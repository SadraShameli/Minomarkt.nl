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
                'label' => 'Title',
                'required' => 1,
            ])
            ->addFields(ReusableFields::imageFocusable('image_desktop', 'Image', ['required' => 1]))
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
