<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Taxonomies;

use App\Core\Content\PostType;
use App\ThirdParty\ACF\Base\BaseTaxonomy;

final class TaxonomyDiet extends BaseTaxonomy
{
    public static string $taxonomyName = 'diet';

    public static string $pluralName = 'Diets';

    public static string $singularName = 'Diet';

    public static string $slug = 'diet';

    public static array|string $postType = PostType::Product->value;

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
