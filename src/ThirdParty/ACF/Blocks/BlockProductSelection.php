<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\Helpers\ProductSelection;
use App\Homepage\DishOpening;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Reusable\ReusableFields;

final class BlockProductSelection extends BaseBlock
{
    public static string $blockName = 'product-selection';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Product Selection';

    public static string $blockIcon = 'products';

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', ['label' => 'Titel', 'instructions' => 'De kop boven de gerechten.', 'required' => true])
            ->addTextarea('description', ['label' => 'Tekst', 'instructions' => 'Staat onder de kop. Leeg: er staat geen tekst.', 'rows' => 3])
            ->addRelationship('selected_products', [
                'label' => 'Gerechten',
                'instructions' => 'Kies producten en sleep ze in de gewenste volgorde. Alleen zichtbare producten die op voorraad zijn worden getoond.',
                'post_type' => PostType::Product->value,
                'post_status' => PostStatus::Publish->value,
                'filters' => ['search', 'taxonomy'],
                'elements' => ['featured_image'],
                'return_format' => 'id',
                'min' => 1,
                'max' => ProductSelection::MAX_PRODUCTS,
            ])
            ->addFields(ReusableFields::button(fieldLabel: 'Link', instructions: 'Staat bij de gerechten. Leeg: er staat geen link.'));
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addSelect(DishOpening::FIELD, [
                'label' => __('Opening van de homepage', 'minomarkt'),
                'instructions' => __('Zo bewegen de gerechten bovenaan de homepage.', 'minomarkt'),
                'choices' => DishOpening::choices(),
                'default_value' => DishOpening::Wheel->value,
                'allow_null' => 0,
                'return_format' => 'value',
            ])
        ;
    }
}
