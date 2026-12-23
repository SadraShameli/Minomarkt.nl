<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Taxonomies;

use App\Core\Content\PostType;
use App\ThirdParty\ACF\Base\BaseTaxonomy;

final class TaxonomyIngredient extends BaseTaxonomy
{
    public static string $taxonomyName = 'ingredient';

    public static string $pluralName = 'Ingredients';

    public static string $singularName = 'Ingredient';

    public static string $slug = 'ingredient';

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
