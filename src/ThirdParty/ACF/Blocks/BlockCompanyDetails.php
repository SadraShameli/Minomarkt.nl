<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Reusable\ReusableFields;
use App\ThirdParty\ACF\Base\BaseBlock;

final class BlockCompanyDetails extends BaseBlock
{
    public static string $blockName = 'company-details';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Company Details';

    public static string $blockIcon = 'screenoptions';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Titel',
                'instructions' => 'De kop bij de contactgegevens.',
            ])
            ->addTextarea('description', [
                'label' => 'Tekst',
                'instructions' => 'Staat onder de kop. Leeg: er staat geen tekst.',
            ])
            ->addFields(ReusableFields::button(fieldLabel: 'Link', instructions: 'Staat onder de contactgegevens. Leeg: er staat geen link.'))
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
