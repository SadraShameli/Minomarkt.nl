<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Taxonomies;

use App\Core\Content\PostType;
use App\ThirdParty\ACF\Base\BaseTaxonomy;

final class TaxonomyAllergen extends BaseTaxonomy
{
    public static string $taxonomyName = 'allergen';

    public static string $pluralName = 'Allergens';

    public static string $singularName = 'Allergen';

    public static string $slug = 'allergen';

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
