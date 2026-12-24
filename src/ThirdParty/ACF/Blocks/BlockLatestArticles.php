<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Reusable\ReusableFields;

final class BlockLatestArticles extends BaseBlock
{
    public const string FIELD_COUNT = 'count';

    private const int DEFAULT_COUNT = 3;

    public static string $blockName = 'latest-articles';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Latest Articles';

    public static string $blockIcon = 'welcome-write-blog';

    public static array $blockKeywords = ['kennisbank', 'blog', 'artikelen', 'seo'];

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', ['label' => 'Titel', 'instructions' => 'De kop boven de artikelen.', 'default_value' => __('Uit de kennisbank', 'minomarkt')])
            ->addTextarea('description', ['label' => 'Tekst', 'instructions' => 'Staat onder de kop. Leeg: er staat geen tekst.', 'rows' => 3])
            ->addFields(ReusableFields::button(fieldLabel: 'Link', instructions: 'Staat bij de artikelen. Leeg: er staat geen link.'))
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addNumber(self::FIELD_COUNT, [
                'label' => 'Aantal artikelen',
                'instructions' => 'Zoveel nieuwste artikelen staan er.',
                'default_value' => self::DEFAULT_COUNT,
                'min' => 1,
                'max' => 12,
            ])
        ;
    }
}
