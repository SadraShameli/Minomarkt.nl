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
                'instructions' => 'De kop boven de pakketten.',
            ])
            ->addRelationship('selected_bundles', [
                'label' => 'Selecteer pakketten',
                'instructions' => 'Deze pakketten staan op de pagina, in deze volgorde. Laat leeg om alle gepubliceerde pakketten te tonen.',
                'post_type' => [PostTypeBundle::$postTypeName],
                'filters' => ['search'],
                'elements' => ['featured_image'],
                'return_format' => 'id',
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
