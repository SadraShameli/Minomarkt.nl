<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Core\Content\PostType;

final class ArticleTexts
{
    private const string FACTS = '<!-- wp:acf/block-ordering-facts {"name":"acf/block-ordering-facts","data":{"title":"Afhalen bij Mino in het kort","_title":"field_block-ordering-facts_title"},"mode":"edit"} /-->';

    private const string PICKUP = <<<'HTML'
        <!-- wp:heading -->
        <h2 class="wp-block-heading">4. Haal je eten op</h2>
        <!-- /wp:heading -->

        <!-- wp:paragraph -->
        <p>Kom op je afhaalmoment naar de winkel in De Mare. Je bestelling staat dan warm voor je klaar.</p>
        <!-- /wp:paragraph -->
        HTML;

    /**
     * @return list<PostTexts>
     */
    public static function all(): array
    {
        return [
            new PostTexts(
                self::id('catering-hoeveel-eten-per-persoon'),
                TextChange::content('Bij elk gerecht op het <a href="/menu/">menu</a> staan de ingrediënten.', 'Op het <a href="/menu/">menu</a> staan de ingrediënten, op de pagina van elk gerecht ook de allergenen.'),
                TextChange::content('<a href="/pakketten/familie-pizza-pakket/">pakketten</a>', '<a href="/pakketten/">pakketten</a>'),
                TextChange::content('We nemen dan contact op om het menu en de prijs af te spreken.', 'We nemen dan contact op om het menu, de prijs en het afhaalmoment af te spreken. Catering is alleen om af te halen, we bezorgen niet.'),
            ),
            new PostTexts(
                self::id('vegetarisch-eten-afhalen-alkmaar'),
                TextChange::content('Pizza Vegetarian, met spinazie, broccoli, maïs, olijven en kappertjes.', 'Pizza Vegetarian, een pittige pizza met spinazie, broccoli, champignons, cherrytomaten, ui, paprika, jalapeño, maïs, olijven en kappertjes.'),
                TextChange::content('gepofte aardappel met boter, mozzarella, champignons, paprika, maïs en olijven.', 'gepofte aardappel met boter, mozzarella, champignons, ui, paprika, maïs, olijven en diverse salade.'),
                TextChange::content('olijven en diverse salade.', 'olijven en gemengde salade.'),
                TextChange::content('<strong>Kumpir Vegetarisch</strong>', '<strong>Kumpir vegetarisch</strong>'),
                TextChange::content('dunne bodem met aubergine, champignons, paprika en mozzarella.', 'dunne bodem met tomatensaus, aubergine, champignons, maïs, olijven, paprika, ui en mozzarella.'),
                TextChange::content('Pizza Mushroom Delight, met champignons en mozzarella;', 'Pizza Mushroom Delight, met tomatensaus, champignons en mozzarella;'),
                TextChange::content('met champignons, artisjok, ui, paprika en cherrytomaten;', 'met tomatensaus, champignons, artisjok, ui, paprika, cherrytomaten en mozzarella;'),
                TextChange::content('een pittige pizza met spinazie,', 'een pittige pizza met tomatensaus, spinazie,'),
                TextChange::content('maïs, olijven en kappertjes.', 'maïs, olijven, kappertjes en mozzarella.'),
                TextChange::content('met boter, mozzarella, champignons,', 'met boter, mozzarella, kruiden, champignons,'),
                TextChange::content('olijven, paprika, ui en mozzarella.', 'olijven, paprika, ui, knoflookgranulaat en mozzarella.'),
                TextChange::content('Op het <a href="/menu/">menu</a> staan per gerecht de ingrediënten en allergenen.', 'Op het <a href="/menu/">menu</a> staan de ingrediënten van elk gerecht. De allergenen staan op de pagina van het gerecht.'),
            ),
            new PostTexts(
                self::id('online-bestellen-en-afhalen'),
                TextChange::content('<a href="/pakketten/gezinspakket/">pakketten</a>', '<a href="/pakketten/">pakketten</a>'),
                TextChange::content('Hieronder zie je de actuele afhaaltijden en betaalmethoden.', 'Onder stap 4 staan de actuele afhaaltijden en betaalmethoden.'),
                TextChange::content(self::FACTS . "\n\n" . self::PICKUP, self::PICKUP . "\n\n" . self::FACTS),
            ),
            new PostTexts(
                self::id('halal-eten-afhalen-alkmaar'),
                TextChange::content('Op het <a href="/menu/">menu</a> staat bij de gerechten ook het label halal. Dat geldt ook voor vleeswaren', 'Dat geldt ook voor vleeswaren'),
                TextChange::content('Populaire halal gerechten om af te halen:', 'Halal gerechten om af te halen:'),
                TextChange::content('<a href="/product-category/kapsalon/">kapsalon</a> met kipdöner,', '<a href="/product-category/kapsalon/">kapsalon</a> met <a href="/product/kapsalon-doner-klein/">kipdöner</a>,'),
                TextChange::content('<a href="/product-category/schotels/">schotels</a> met adana kebab,', '<a href="/product-category/schotels/">schotels</a> met <a href="/product/adana-kebab-schotel/">Adana kebab</a>,'),
                TextChange::content('<a href="/product-category/burgers-en-snacks/">burgers</a> met huisgemaakte runderburger;', '<a href="/product-category/burgers-en-snacks/">burgers</a> met <a href="/product/mino-burger/">huisgemaakte runderburger</a>;'),
                TextChange::content('zoals de Pizza Dubbele Salami en', 'zoals de <a href="/product/pizza-dubbele-salami/">Pizza Dubbele Salami</a> en'),
                TextChange::content('zoals de Mino King Kebab Special.', 'zoals de <a href="/product/mino-king-kebab-special/">Mino King Kebab Special</a>.'),
                TextChange::content('Mino Markt is ook een winkel. Naast eten van de grill vind je bij ons vers halal vlees en Perzische en Midden-Oosterse boodschappen.', 'Naast onze grill hebben we een winkel, Mino Markt. Daar vind je vers halal vlees en Turkse en Perzische boodschappen.'),
                TextChange::content('Bij elk gerecht op het menu staan de ingrediënten.', 'Op het <a href="/menu/">menu</a> staan de ingrediënten van elk gerecht. De allergenen staan op de pagina van het gerecht.'),
            ),
            new PostTexts(
                self::id('wat-is-kumpir'),
                TextChange::content('geserveerd met diverse salade.', 'geserveerd met gemengde salade.'),
                TextChange::content(', met kipdöner en kalfsdöner;', ', met kipdöner, kalfsdöner, ui en paprika;'),
                TextChange::content('Kumpir Full of Chicken, met kipfilet, kipgyros en maïs;', 'Kumpir Full of Chicken, met kipfilet, kipgyros, ui, paprika en maïs;'),
                TextChange::content('Kumpir Pizza Topping, met pepperoni, salami en kalfsbacon;', 'Kumpir Pizza Topping, met pepperoni, salami, kalfsbacon, ui, paprika en olijven;'),
                TextChange::content('Kumpir Vegetarisch, met champignons, paprika, maïs en olijven.', 'Kumpir Vegetarisch, met champignons, ui, paprika, maïs en olijven.'),
                TextChange::content('met kipdöner, kalfsdöner, ui en paprika;', 'met kruiden, kipdöner, kalfsdöner, ui en paprika;'),
                TextChange::content('met champignons, ui, paprika, maïs en olijven.', 'met kruiden, champignons, ui, paprika, maïs en olijven.'),
            ),
            new PostTexts(
                self::id('turkse-pizza-lahmacun'),
                TextChange::content('Turkse pizza vega, met aubergine, champignons, maïs, olijven, paprika en mozzarella;', 'Turkse pizza vega, met tomatensaus, aubergine, champignons, maïs, olijven, paprika, ui en mozzarella;'),
                TextChange::content('olijven, paprika, ui en mozzarella;', 'olijven, paprika, ui, knoflookgranulaat en mozzarella;'),
            ),
            new PostTexts(
                self::id('wat-is-een-kapsalon'),
                TextChange::content('kapsalon kipfilet, met champignons, paprika, maïs en cheddar;', 'kapsalon kipfilet, met champignons, ui, paprika, maïs, olijven, cheddar en mozzarella;'),
                TextChange::content('kapsalon pizza topping, met kalfsbacon, kalkoenham, pepperoni en salami;', 'kapsalon pizza topping, met kalfsbacon, kalkoenham, pepperoni, salami, ui, paprika, cheddar en mozzarella;'),
            ),
        ];
    }

    private static function id(string $slug): int
    {
        return get_page_by_path($slug, OBJECT, PostType::KnowledgeBase->value)->ID ?? 0;
    }
}
