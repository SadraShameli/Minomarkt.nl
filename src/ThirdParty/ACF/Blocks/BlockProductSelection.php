<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks;

use App\Helpers\ProductSelection;
use App\Homepage\DishOpening;
use App\ThirdParty\ACF\Base\BaseBlock;
use App\ThirdParty\ACF\Reusable\ReusableFields;
use Timber\Timber;

final class BlockProductSelection extends BaseBlock
{
    private const string FIELD_COMPACT = 'compact';

    public static string $blockName = 'product-selection';

    public static bool $searchIndexable = false;

    public static string $blockTitle = 'Product Selection';

    public static string $blockIcon = 'products';

    protected function renderCallback(array $context, array $fields, array $block, string $content = '', bool $is_preview = true): void
    {
        $values = $fields['selected_products'] ?? [];
        $context['compactProducts'] = !empty($fields[self::FIELD_COMPACT]);
        $context['productCards'] = ProductSelection::build(is_array($values) ? $values : []);
        if ($context['productCards'] === []) {
            return;
        }

        Timber::render('blocks/product-selection.twig', $context);
    }

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('title', ['label' => 'Title', 'required' => true])
            ->addTextarea('description', ['label' => 'Description', 'rows' => 3])
            ->addRelationship('selected_products', [
                'label' => 'Products',
                'instructions' => 'Kies producten en sleep ze in de gewenste volgorde. Alleen zichtbare producten die op voorraad zijn worden getoond.',
                'post_type' => 'product',
                'post_status' => 'publish',
                'filters' => ['search', 'taxonomy'],
                'elements' => ['featured_image'],
                'return_format' => 'id',
                'min' => 1,
                'max' => ProductSelection::MAX_PRODUCTS,
            ])
            ->addFields(ReusableFields::button());
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addTrueFalse(self::FIELD_COMPACT, [
                'label' => __('Compacte weergave', 'minomarkt'),
                'instructions' => __('Toon meer producten naast elkaar met kleinere afbeeldingen.', 'minomarkt'),
                'ui' => true,
                'default_value' => false,
            ])
            ->addSelect(DishOpening::FIELD, [
                'label' => __('Opening van de homepage', 'minomarkt'),
                'instructions' => __('Zo bewegen de gerechten bovenaan de homepage. Op andere pagina\'s heeft deze keuze geen effect.', 'minomarkt'),
                'choices' => DishOpening::choices(),
                'default_value' => DishOpening::Wheel->value,
                'allow_null' => 0,
                'return_format' => 'value',
            ])
        ;
    }
}
