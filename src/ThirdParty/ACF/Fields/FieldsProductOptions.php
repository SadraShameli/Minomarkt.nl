<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Fields;

use App\Core\Content\PostType;
use App\ThirdParty\ACF\Base\BaseFields;
use App\Product\Product;
use App\Product\OptionBindingField;

final class FieldsProductOptions extends BaseFields
{
    public static string $location = 'post_type';

    public static string $locationSlug = PostType::Product->value;

    public static string $locationName = 'Product Options';

    protected function addFields(): void
    {
        $this->fields
            ->addTab('product_options', [
                'label' => 'Product-opties',
            ])
            ->addRepeater(Product::FIELD_OPTION_GROUP_BINDINGS, [
                'label' => 'Toegewezen optie-groepen',
                'layout' => 'block',
                'button_label' => 'Voeg optie-groep toe',
                'instructions' => 'Selecteer welke gedeelde optie-groepen op dit product getoond worden.',
            ])
            ->addPostObject(OptionBindingField::Group->value, [
                'label' => 'Optie-groep',
                'post_type' => ['mino_option_group'],
                'return_format' => 'id',
                'required' => 1,
                'allow_null' => 0,
                'ui' => 1,
            ])
            ->addRepeater(OptionBindingField::Overrides->value, [
                'label' => 'Overrides per optie',
                'layout' => 'table',
                'button_label' => 'Voeg override toe',
                'instructions' => 'Verberg of overschrijf prijzen van losse opties voor dit specifieke product.',
            ])
            ->addText(OptionBindingField::Slug->value, [
                'label' => 'Optie slug',
                'required' => 1,
            ])
            ->addSelect('available_override', [
                'label' => 'Beschikbaarheid',
                'choices' => [
                    '' => 'Erven',
                    'available' => 'Beschikbaar',
                    'unavailable' => 'Onbeschikbaar',
                ],
                'default_value' => '',
                'allow_null' => 0,
            ])
            ->addNumber('price_delta_override', [
                'label' => 'Toeslag override (€, leeg = erven)',
                'allow_null' => 1,
                'step' => 0.01,
            ])
            ->addNumber(OptionBindingField::StockQuantity->value, [
                'label' => 'Voorraad (leeg = onbeperkt)',
                'instructions' => 'Fysieke voorraad voor deze optie. Reserveringen tellen mee bij afrekenen; bij 0 wordt de optie verborgen.',
                'allow_null' => 1,
                'min' => 0,
                'step' => 1,
            ])
            ->addText('label_override', [
                'label' => 'Label override',
            ])
            ->endRepeater()
            ->endRepeater()
        ;
    }
}
