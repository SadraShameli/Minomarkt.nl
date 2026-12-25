<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\PostTypes;

use App\Core\Content\PostType;
use App\ThirdParty\ACF\Base\BasePostType;

final class PostTypeBundle extends BasePostType
{
    public static string $postTypeName = PostType::Bundle->value;

    public static string $pluralName = 'Pakketten';

    public static string $singularName = 'Pakket';

    public static string $slug = 'pakketten';

    public static string $menuIcon = 'dashicons-archive';

    public static bool $public = true;

    public static bool $publiclyQueryable = true;

    public const string SQUARE_IMAGE = 'square_image';

    protected static bool $hasArchive = true;

    protected function addFieldsContent(): void
    {
        $this->fields
            ->addText('subtitle', [
                'label' => 'Subtitel',
            ])
            ->addTextarea('description', [
                'label' => 'Omschrijving',
                'instructions' => 'De eerste zin noemt de inhoud. Wat erna komt, zoals "Om te delen.", staat op de pagina van het pakket.',
                'rows' => 3,
            ])
            ->addText('badge', [
                'label' => 'Badge',
                'instructions' => 'Bijv. "Bespaar 10%"',
            ])
            ->addImage(self::SQUARE_IMAGE, [
                'label' => 'Vierkante foto',
                'instructions' => 'Voor de opening van de pakketpagina. Leeg: de gewone foto wordt vierkant bijgesneden.',
                'required' => 0,
                'return_format' => 'id',
            ])
        ;
    }

    protected function addFields(): void
    {
    }

    protected function addFieldsRelations(): void
    {
        $this->fields
            ->addRepeater('bundle_items', [
                'label' => 'Producten in dit pakket',
                'layout' => 'block',
                'button_label' => 'Voeg product toe',
                'min' => 1,
            ])
                ->addPostObject('product', [
                    'label' => 'Product',
                    'post_type' => [PostType::Product->value],
                    'return_format' => 'id',
                    'required' => 1,
                ])
                ->addNumber('quantity', [
                    'label' => 'Aantal',
                    'default_value' => 1,
                    'min' => 1,
                ])
            ->endRepeater()
        ;
    }

    protected function addFieldsSettings(): void
    {
        $this->fields
            ->addSelect('price_mode', [
                'label' => 'Prijsmodus',
                'choices' => [
                    'sum' => 'Som van producten (geen korting)',
                    'percent' => 'Percentage korting',
                    'fixed_discount' => 'Vast bedrag korting (€)',
                    'fixed_price' => 'Vaste pakketprijs (€)',
                ],
                'default_value' => 'sum',
                'allow_null' => 0,
                'return_format' => 'value',
            ])
            ->addNumber('price_value', [
                'label' => 'Waarde (percentage of bedrag)',
                'default_value' => 0,
                'min' => 0,
                'step' => 0.01,
                'conditional_logic' => [[['field' => 'price_mode', 'operator' => '!=', 'value' => 'sum']]],
            ])
        ;
    }
}
