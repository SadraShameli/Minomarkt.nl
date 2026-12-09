<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Taxonomies;

use App\ThirdParty\ACF\Base\BaseTaxonomy;

final class TaxonomyTopping extends BaseTaxonomy
{
    public static string $taxonomyName = 'topping';

    public static string $pluralName = 'Toppings';

    public static string $singularName = 'Topping';

    public static string $slug = 'topping';

    public static array|string $postType = 'product';

    public static bool $showUi = false;

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addNumber('price', [
                'label' => 'Price',
                'instructions' => 'Additional price for this topping',
                'required' => 1,
                'min' => 0,
                'step' => 0.01,
            ]);
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
    }
}
