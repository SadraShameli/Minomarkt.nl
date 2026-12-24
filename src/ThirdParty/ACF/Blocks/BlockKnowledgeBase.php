<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;

final class BlockKnowledgeBase extends BaseBlock
{
    public static string $blockName = 'knowledge-base';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Knowledge Base';

    public static string $blockIcon = 'book-alt';

    public static string $blockMessage = 'Alle artikelen met zoeken, filter op onderwerp en genummerde pagina\'s';

    public static array $blockKeywords = ['kennisbank', 'artikelen', 'blog', 'zoeken'];

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', [
                'label' => 'Titel',
                'instructions' => 'De kop boven de artikelen. Leeg: er staat geen kop.',
                'default_value' => __('Alle artikelen', 'minomarkt'),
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
