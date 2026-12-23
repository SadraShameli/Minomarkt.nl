<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Taxonomies;

use App\Core\Content\PostType;
use App\ThirdParty\ACF\Base\BaseTaxonomy;

final class TaxonomyKnowledgeBaseTopic extends BaseTaxonomy
{
    public static string $taxonomyName = 'mino_knowledge_topic';

    public static string $pluralName = 'Onderwerpen';

    public static string $singularName = 'Onderwerp';

    public static string $slug = 'kennisbank-onderwerp';

    public static array|string $postType = PostType::KnowledgeBase->value;

    protected function addFieldsContent(): void
    {
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
