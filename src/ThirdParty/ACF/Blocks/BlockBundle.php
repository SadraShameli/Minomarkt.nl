<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\PostTypes\PostTypeBundle;

final class BlockBundle extends BaseBlock
{
    public static string $blockName = 'bundle';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Pakketten';

    public static string $blockIcon = 'archive';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Titel',
            ])
            ->addRelationship('selected_bundles', [
                'label' => 'Selecteer pakketten',
                'instructions' => 'Laat leeg om alle gepubliceerde pakketten te tonen.',
                'post_type' => [PostTypeBundle::$postTypeName],
                'filters' => ['search'],
                'elements' => ['featured_image'],
                'return_format' => 'id',
            ])
            ->addSelect('display', [
                'label' => 'Weergave',
                'choices' => [
                    'grid' => 'Grid',
                    'single' => 'Enkel (uitgelicht)',
                    'slider' => 'Slider',
                ],
                'default_value' => 'grid',
                'allow_null' => 0,
                'return_format' => 'value',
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
