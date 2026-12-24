<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Fields;

use App\Product\CategoryField;
use App\Product\CategoryKind;
use App\Product\CategoryPlace;
use App\Product\ProductTaxonomy;
use App\ThirdParty\ACF\Base\BaseFields;

final class FieldsProductCategory extends BaseFields
{
    public static string $location = 'taxonomy';

    public static string $locationSlug = ProductTaxonomy::Category->value;

    public static string $locationName = 'Categorie op de site';

    protected function addFields(): void
    {
        $kinds = [];
        foreach (CategoryKind::cases() as $kind) {
            $kinds[$kind->value] = $kind->label();
        }

        $places = [];
        foreach (CategoryPlace::cases() as $place) {
            $places[$place->value] = $place->label();
        }

        $this->fields
            ->addSelect(CategoryField::Kind->value, [
                'label' => 'Soort gerecht',
                'instructions' => 'Bepaalt de getekende plaatjes bij Eten bestellen, Zoeken en Pakketten. Alle categorieën met de soort Pizza staan samen in één groep op de homepage en bij Eten bestellen. Leeg: een getekend bord.',
                'choices' => $kinds,
                'allow_null' => 1,
                'return_format' => 'value',
            ])
            ->addCheckbox(CategoryField::HiddenPlaces->value, [
                'label' => 'Hier niet tonen',
                'instructions' => 'Een categorie met gerechten komt vanzelf overal te staan. Vink aan waar je deze categorie niet wilt zien.',
                'choices' => $places,
                'return_format' => 'value',
            ])
            ->addText(CategoryField::HomeName->value, [
                'label' => 'Korte naam op de homepage',
                'instructions' => 'De tekst op de knop bij de gerechten op de homepage. Leeg: de naam van de categorie. Verander je de naam van de categorie, dan wordt dit veld leeg, zodat de homepage de nieuwe naam toont. Bij de soort Pizza staat er altijd Pizza.',
            ])
            ->addNumber(CategoryField::HomePosition->value, [
                'label' => 'Plek op de homepage',
                'instructions' => 'Nummer 1 staat vooraan, direct na Favorieten. Leeg: achteraan, in de volgorde van de lijst met categorieën.',
                'min' => 1,
                'step' => 1,
            ])
        ;
    }
}
