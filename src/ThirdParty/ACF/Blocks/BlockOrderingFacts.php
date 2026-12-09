<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\ThirdParty\ACF\PostTypes\PostTypeKnowledgeBase;
use App\ServiceArea\ShopFact;
use App\ThirdParty\ACF\Base\BaseBlock;
use Timber\Timber;

final class BlockOrderingFacts extends BaseBlock
{
    public static string $blockName = 'ordering-facts';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Ordering Facts';

    public static string $blockIcon = 'clipboard';

    public static string $blockMessage = 'Toont afhaaltijden, bestelmomenten, betaalmethoden, parkeren en bezorgen uit de instellingen';

    public static array $blockKeywords = ['afhalen', 'openingstijden', 'betalen', 'bestellen'];

    protected function renderCallback(array $context, array $fields, array $block, string $content = '', bool $is_preview = true): void
    {
        $context['facts'] = array_map(static fn (ShopFact $fact): array => $fact->toContext(), ShopFact::practical());
        $context['contained'] = !is_singular(PostTypeKnowledgeBase::$postTypeName);

        Timber::render('blocks/ordering-facts.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', ['label' => 'Title', 'default_value' => __('Praktische informatie', 'minomarkt')])
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
