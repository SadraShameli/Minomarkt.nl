<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;

final class BlockPhotoGallery extends BaseBlock
{
    public static string $blockName = 'photo-gallery';

    public static string $blockTitle = 'Photo Gallery';

    public static string $blockIcon = 'format-gallery';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', ['label' => 'Titel', 'instructions' => 'De kop boven de foto\'s. Leeg: er staat geen kop.'])
            ->addTextarea('description', ['label' => 'Tekst', 'instructions' => 'Staat onder de kop. Leeg: er staat geen tekst.', 'rows' => 3])
            ->addGallery('images', [
                'label' => __('Foto’s', 'minomarkt'),
                'instructions' => 'De foto\'s in dit deel van de pagina, in deze volgorde.',
                'return_format' => 'id',
                'preview_size' => 'medium',
                'min' => 2,
                'max' => 6,
                'required' => true,
            ]);
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
