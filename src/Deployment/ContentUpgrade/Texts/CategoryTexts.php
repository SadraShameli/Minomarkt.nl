<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

use App\Product\CategoryField;
use App\Product\ProductTaxonomy;

final class CategoryTexts
{
    /**
     * @return list<TextChange>
     */
    public static function changes(): array
    {
        return [
            self::name('speciale-pizza-s', 'Speciale pizza\'s', 'Speciale pizza’s'),
            self::name('klassieke-pizza-s', 'Klassieke pizza\'s', 'Klassieke pizza’s'),
            self::name('vegetarische-pizza-s', 'Vegetarische pizza\'s', 'Vegetarische pizza’s'),
            self::name('kip-pizza-s', 'Kip pizza\'s', 'Kippizza’s'),
            self::name('vlees-pizza-s', 'Vlees pizza\'s', 'Vleespizza’s'),
            self::name('barbecue-pizza-s', 'Barbecue pizza\'s', 'Barbecuepizza’s'),
            self::name('tonijn-pizza-s', 'Tonijn pizza\'s', 'Tonijnpizza’s'),
            self::name('turkse-pizza-s', 'Turkse pizza\'s', 'Turkse pizza’s'),
            self::sameNameAtHome('wraps-en-broodjes', 'Döner en wraps'),
            self::sameNameAtHome('burgers-en-snacks', 'Burgers'),
            self::sameNameAtHome('turkse-pizza-s', 'Turkse pizza'),
            self::sameNameAtHome('calzone', 'Calzone'),
            self::description('burgers-en-snacks', 'Verder chicken wings', 'Ook chicken wings'),
            self::description('klassieke-pizza-s', 'kip pizza\'s', 'kippizza’s'),
            self::description('klassieke-pizza-s', 'tonijn pizza\'s', 'tonijnpizza’s'),
            self::description('vlees-pizza-s', 'barbecue pizza\'s', 'barbecuepizza’s'),
            self::description('vlees-pizza-s', 'pepperoni en worst', 'pepperoni en salami'),
            self::description('barbecue-pizza-s', 'vlees pizza\'s', 'vleespizza’s'),
            self::description('calzone', 'Het deeg wordt extra afgetopt met speciale kruiden.', 'Op het deeg strooien we speciale kruiden.'),
            self::description('kumpir', 'diverse salade', 'gemengde salade'),
            self::description('kumpir', 'Kumpir Pizza Topping en Kumpir Vegetarisch', 'Kumpir pizzatopping en Kumpir vegetarisch'),
            self::description('turkse-pizza-s', 'döner mix', 'dönermix'),
            self::description('wraps-en-broodjes', 'en adana kebab in een wrap', 'en Adana kebab in een wrap'),
            self::description('wraps-en-broodjes', 'döner mix, lamsshoarma, falafel of wrap adana kebab', 'dönermix, lamsshoarma, falafel of Adana kebab'),
            self::description('kapsalon', 'Kapsalon: patat met vlees', 'Patat met vlees'),
            self::description('kapsalon', 'pizza topping', 'pizzatopping'),
            self::description('schotels', 'Schotels met rijst of patat en saus naar keuze.', 'Met rijst of patat, salade en saus naar keuze.'),
            self::description('schotels', 'döner mix', 'dönermix'),
            self::description('schotels', 'adana kebab', 'Adana kebab'),
            self::description('schotels', 'de Mino mix.', 'de Mino mixschotel.'),
            self::description('salades', 'Mix salade', 'Mixsalade'),
            self::description('speciale-pizza-s', 'izza\'s', 'izza’s'),
            self::description('klassieke-pizza-s', 'izza\'s', 'izza’s'),
            self::description('vegetarische-pizza-s', 'izza\'s', 'izza’s'),
            self::description('kip-pizza-s', 'izza\'s', 'izza’s'),
            self::description('vlees-pizza-s', 'izza\'s', 'izza’s'),
            self::description('barbecue-pizza-s', 'izza\'s', 'izza’s'),
            self::description('tonijn-pizza-s', 'izza\'s', 'izza’s'),
            self::searchResult('kip-pizza-s', TermSeoField::Title, 'Kip pizza\'s', 'Kippizza’s'),
            self::searchResult('vlees-pizza-s', TermSeoField::Title, 'Vlees pizza\'s', 'Vleespizza’s'),
            self::searchResult('tonijn-pizza-s', TermSeoField::Title, 'Tonijn pizza\'s', 'Tonijnpizza’s'),
            self::searchResult('barbecue-pizza-s', TermSeoField::Title, 'Barbecue pizza\'s', 'Barbecuepizza’s'),
            self::searchResult('speciale-pizza-s', TermSeoField::Title, 'pizza\'s', 'pizza’s'),
            self::searchResult('klassieke-pizza-s', TermSeoField::Title, 'pizza\'s', 'pizza’s'),
            self::searchResult('vegetarische-pizza-s', TermSeoField::Title, 'pizza\'s', 'pizza’s'),
            self::searchResult('turkse-pizza-s', TermSeoField::Title, 'pizza\'s', 'pizza’s'),
            self::searchResult('speciale-pizza-s', TermSeoField::Description, 'pizza\'s', 'pizza’s'),
            self::searchResult('klassieke-pizza-s', TermSeoField::Description, 'pizza\'s', 'pizza’s'),
            self::searchResult('vegetarische-pizza-s', TermSeoField::Description, 'pizza\'s', 'pizza’s'),
            self::searchResult('turkse-pizza-s', TermSeoField::Description, 'pizza\'s', 'pizza’s'),
            self::searchResult('kip-pizza-s', TermSeoField::Description, 'Pizza\'s', 'Pizza’s'),
            self::searchResult('vlees-pizza-s', TermSeoField::Description, 'Pizza\'s', 'Pizza’s'),
            self::searchResult('tonijn-pizza-s', TermSeoField::Description, 'Pizza\'s', 'Pizza’s'),
            self::searchResult('barbecue-pizza-s', TermSeoField::Description, 'Pizza\'s', 'Pizza’s'),
            self::searchResult('schotels', TermSeoField::Description, 'Mino mix.', 'Mino mixschotel.'),
            self::searchResult('salades', TermSeoField::Description, 'mix salade', 'mixsalade'),
            self::other(ProductTaxonomy::Ingredient, 'jalapeno-pepers', 'Jalapeño pepers', 'Jalapeño'),
            self::other(ProductTaxonomy::Allergen, 'pindas', 'Pinda\'s', 'Pinda’s'),
        ];
    }

    private static function name(string $slug, string $old, string $new): TextChange
    {
        return self::other(ProductTaxonomy::Category, $slug, $old, $new);
    }

    private static function other(ProductTaxonomy $taxonomy, string $slug, string $old, string $new): TextChange
    {
        return TextChange::whole(new TermText(new KnownTerm($taxonomy, $slug), TermField::Name), $old, $new);
    }

    private static function sameNameAtHome(string $slug, string $old): TextChange
    {
        return TextChange::whole(new TermMetaText(self::category($slug), CategoryField::HomeName->value), $old, '');
    }

    private static function description(string $slug, string $old, string $new): TextChange
    {
        return TextChange::part(new TermText(self::category($slug), TermField::Description), $old, $new);
    }

    private static function searchResult(string $slug, TermSeoField $field, string $old, string $new): TextChange
    {
        return TextChange::part(new TermSeoText(self::category($slug), $field), $old, $new);
    }

    private static function category(string $slug): KnownTerm
    {
        return new KnownTerm(ProductTaxonomy::Category, $slug);
    }
}
