<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Helpers\HeroSearch;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Reusable\ReusableFields;
use Timber\Timber;

final class BlockHero extends BaseBlock
{
    public static string $blockName = 'hero';

    public static ?string $heroImageField = 'image';

    public static string $blockTitle = 'Hero';

    public static string $blockIcon = 'superhero-alt';

    protected function renderCallback(
        array $context,
        array $fields,
        array $block,
        string $content = '',
        bool $is_preview = true,
    ): void {
        $context[HeroSearch::CONTEXT_KEY] = HeroSearch::isShown($fields);

        Timber::render('blocks/hero.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Title',
            ])
            ->addFields(ReusableFields::image())
            ->addRepeater('buttons')
            ->addFields(ReusableFields::button())
            ->endRepeater()
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addFields(ReusableFields::search())
        ;
    }
}
