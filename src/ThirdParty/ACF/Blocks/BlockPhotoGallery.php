<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;
use Timber\Timber;

final class BlockPhotoGallery extends BaseBlock
{
    public static string $blockName = 'photo-gallery';

    public static string $blockTitle = 'Photo Gallery';

    public static string $blockIcon = 'format-gallery';

    protected function renderCallback(array $context, array $fields, array $block, string $content = '', bool $is_preview = true): void
    {
        if (empty($fields['images'])) {
            return;
        }

        Timber::render('blocks/photo-gallery.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', ['label' => 'Title'])
            ->addTextarea('description', ['label' => 'Description', 'rows' => 3])
            ->addGallery('images', [
                'label' => __('Foto’s', 'minomarkt'),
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
