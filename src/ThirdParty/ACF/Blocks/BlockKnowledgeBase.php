<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\Facet\KnowledgeBaseFacet;
use Timber\Timber;

final class BlockKnowledgeBase extends BaseBlock
{
    public static string $blockName = 'knowledge-base';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Knowledge Base';

    public static string $blockIcon = 'book-alt';

    public static string $blockMessage = 'Alle artikelen met zoeken (Relevanssi), filter op onderwerp en paginering (FacetWP)';

    public static array $blockKeywords = ['kennisbank', 'artikelen', 'blog', 'zoeken'];

    protected function renderCallback(array $context, array $fields, array $block, string $content = '', bool $is_preview = true): void
    {
        if (!function_exists('FWP')) {
            error_log('[Mino KnowledgeBase] FacetWP is not active; knowledge base block not rendered');

            return;
        }

        $context['facets'] = [
            'search' => KnowledgeBaseFacet::Search->value,
            'category' => KnowledgeBaseFacet::Category->value,
            'count' => KnowledgeBaseFacet::Count->value,
            'template' => KnowledgeBaseFacet::TEMPLATE,
        ];

        Timber::render('blocks/knowledge-base.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', ['label' => 'Title', 'default_value' => __('Alle artikelen', 'minomarkt')])
            ->addTextarea('description', ['label' => 'Description', 'rows' => 3])
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
