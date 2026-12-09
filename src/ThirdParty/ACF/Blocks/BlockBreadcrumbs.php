<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;
use Timber\Timber;

final class BlockBreadcrumbs extends BaseBlock
{
    public static string $blockName = 'breadcrumbs';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Breadcrumbs';

    public static string $blockIcon = 'arrow-right-alt';

    public static array $blockKeywords = ['navigation', 'trail'];

    protected function renderCallback(
        array $context,
        array $fields,
        array $block,
        string $content = '',
        bool $is_preview = true,
    ): void {
        Timber::render('blocks/breadcrumbs.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addTrueFalse('has_container', [
                'label' => 'Has Container',
                'default_value' => true,
                'ui' => true,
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
