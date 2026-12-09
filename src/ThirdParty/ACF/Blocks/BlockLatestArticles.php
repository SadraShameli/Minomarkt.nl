<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Helpers\ArticleContext;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\PostTypes\PostTypeKnowledgeBase;
use App\ThirdParty\ACF\Reusable\ReusableFields;
use Timber\Timber;

final class BlockLatestArticles extends BaseBlock
{
    private const string FIELD_COUNT = 'count';

    private const int DEFAULT_COUNT = 3;

    public static string $blockName = 'latest-articles';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Latest Articles';

    public static string $blockIcon = 'welcome-write-blog';

    public static array $blockKeywords = ['kennisbank', 'blog', 'artikelen', 'seo'];

    protected function renderCallback(array $context, array $fields, array $block, string $content = '', bool $is_preview = true): void
    {
        $count = (int) ($fields[self::FIELD_COUNT] ?? self::DEFAULT_COUNT);
        $context['cards'] = ArticleContext::latest($count > 0 ? $count : self::DEFAULT_COUNT, is_singular(PostTypeKnowledgeBase::$postTypeName) ? (int) get_the_ID() : 0);
        if ($context['cards'] === []) {
            return;
        }

        Timber::render('blocks/latest-articles.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', ['label' => 'Title', 'default_value' => __('Uit de kennisbank', 'minomarkt')])
            ->addTextarea('description', ['label' => 'Description', 'rows' => 3])
            ->addFields(ReusableFields::button())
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
                'default_value' => self::DEFAULT_COUNT,
                'min' => 1,
                'max' => 12,
            ])
        ;
    }
}
