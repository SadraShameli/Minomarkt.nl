<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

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
     * @return list<TextChange>
     */
    public static function changes(): array
    {
        return [
            ...self::article('catering-hoeveel-eten-per-persoon', [
                'Bij elk gerecht op het <a href="/menu/">menu</a> staan de ingrediënten.' => 'Op het <a href="/menu/">menu</a> staan de ingrediënten, op de pagina van elk gerecht ook de allergenen.',
                '<a href="/pakketten/familie-pizza-pakket/">pakketten</a>' => '<a href="/pakketten/">pakketten</a>',
                'We nemen dan contact op om het menu en de prijs af te spreken.' => 'We nemen dan contact op om het menu, de prijs en het afhaalmoment af te spreken. Catering is alleen om af te halen, we bezorgen niet.',
            ]),
            ...self::article('vegetarisch-eten-afhalen-alkmaar', [
                'Pizza Vegetarian, met spinazie, broccoli, maïs, olijven en kappertjes.' => 'Pizza Vegetarian, een pittige pizza met spinazie, broccoli, champignons, cherrytomaten, ui, paprika, jalapeño, maïs, olijven en kappertjes.',
                'gepofte aardappel met boter, mozzarella, champignons, paprika, maïs en olijven.' => 'gepofte aardappel met boter, mozzarella, champignons, ui, paprika, maïs, olijven en diverse salade.',
                'olijven en diverse salade.' => 'olijven en gemengde salade.',
                '</strong>: de mixsalade en de Griekse salade' => '</strong>: de <a href="/product/mix-salade/">mixsalade</a> en de Griekse salade',
                '<strong>Kumpir Vegetarisch</strong>' => '<strong>Kumpir vegetarisch</strong>',
                'dunne bodem met aubergine, champignons, paprika en mozzarella.' => 'dunne bodem met tomatensaus, aubergine, champignons, maïs, olijven, paprika, ui en mozzarella.',
                'Pizza Mushroom Delight, met champignons en mozzarella;' => 'Pizza Mushroom Delight, met tomatensaus, champignons en mozzarella;',
                'met champignons, artisjok, ui, paprika en cherrytomaten;' => 'met tomatensaus, champignons, artisjok, ui, paprika, cherrytomaten en mozzarella;',
                'een pittige pizza met spinazie,' => 'een pittige pizza met tomatensaus, spinazie,',
                'maïs, olijven en kappertjes.' => 'maïs, olijven, kappertjes en mozzarella.',
                'met boter, mozzarella, champignons,' => 'met boter, mozzarella, kruiden, champignons,',
                'olijven, paprika, ui en mozzarella.' => 'olijven, paprika, ui, knoflookgranulaat en mozzarella.',
                'Op het <a href="/menu/">menu</a> staan per gerecht de ingrediënten en allergenen.' => 'Op het <a href="/menu/">menu</a> staan de ingrediënten van elk gerecht. De allergenen staan op de pagina van het gerecht.',
            ]),
            ...self::article('online-bestellen-en-afhalen', [
                '<a href="/pakketten/gezinspakket/">pakketten</a>' => '<a href="/pakketten/">pakketten</a>',
                'Hieronder zie je de actuele afhaaltijden en betaalmethoden.' => 'Onder stap 4 staan de actuele afhaaltijden en betaalmethoden.',
                self::FACTS . "\n\n" . self::PICKUP => self::PICKUP . "\n\n" . self::FACTS,
            ]),
            ...self::article('halal-eten-afhalen-alkmaar', [
                'Op het <a href="/menu/">menu</a> staat bij de gerechten ook het label halal. Dat geldt ook voor vleeswaren' => 'Dat geldt ook voor vleeswaren',
                'Populaire halal gerechten om af te halen:' => 'Halal gerechten om af te halen:',
                '<a href="/product-category/kapsalon/">kapsalon</a> met kipdöner,' => '<a href="/product-category/kapsalon/">kapsalon</a> met <a href="/product/kapsalon-doner-klein/">kipdöner</a>,',
                '<a href="/product-category/schotels/">schotels</a> met adana kebab,' => '<a href="/product-category/schotels/">schotels</a> met <a href="/product/adana-kebab-schotel/">Adana kebab</a>,',
                '</a>, kalfsdöner of lamsshoarma;' => '</a>, <a href="/product/kapsalon-kalfsdoner-klein/">kalfsdöner</a> of <a href="/product/kapsalon-lamsshoarma/">lamsshoarma</a>;',
                '</a>, kipsis, lamskoteletten of kalfsspareribs;' => '</a>, <a href="/product/kipsis-schotel/">kipsis</a>, <a href="/product/lamskotelet-schotel/">lamskoteletten</a> of <a href="/product/kalfsspareribs-schotel-500-g/">kalfsspareribs</a>;',
                '<a href="/product-category/burgers-en-snacks/">burgers</a> met huisgemaakte runderburger;' => '<a href="/product-category/burgers-en-snacks/">burgers</a> met <a href="/product/mino-burger/">huisgemaakte runderburger</a>;',
                'zoals de Pizza Dubbele Salami en' => 'zoals de <a href="/product/pizza-dubbele-salami/">Pizza Dubbele Salami</a> en',
                'zoals de Mino King Kebab Special.' => 'zoals de <a href="/product/mino-king-kebab-special/">Mino King Kebab Special</a>.',
                'Mino Markt is ook een winkel. Naast eten van de grill vind je bij ons vers halal vlees en Perzische en Midden-Oosterse boodschappen.' => 'Naast onze grill hebben we een winkel, Mino Markt. Daar vind je vers halal vlees en Turkse en Perzische boodschappen.',
                'Bij elk gerecht op het menu staan de ingrediënten.' => 'Op het <a href="/menu/">menu</a> staan de ingrediënten van elk gerecht. De allergenen staan op de pagina van het gerecht.',
            ]),
            ...self::article('wat-is-kumpir', [
                'geserveerd met diverse salade.' => 'geserveerd met gemengde salade.',
                ', met kipdöner en kalfsdöner;' => ', met kipdöner, kalfsdöner, ui en paprika;',
                'Kumpir Full of Chicken, met kipfilet, kipgyros en maïs;' => 'Kumpir Full of Chicken, met kipfilet, kipgyros, ui, paprika en maïs;',
                'Kumpir Pizza Topping, met pepperoni, salami en kalfsbacon;' => 'Kumpir Pizza Topping, met pepperoni, salami, kalfsbacon, ui, paprika en olijven;',
                'Kumpir Vegetarisch, met champignons, paprika, maïs en olijven.' => 'Kumpir Vegetarisch, met champignons, ui, paprika, maïs en olijven.',
                'met kipdöner, kalfsdöner, ui en paprika;' => 'met kruiden, kipdöner, kalfsdöner, ui en paprika;',
                'met champignons, ui, paprika, maïs en olijven.' => 'met kruiden, champignons, ui, paprika, maïs en olijven.',
            ]),
            ...self::article('turkse-pizza-lahmacun', [
                'Turkse pizza kipdöner, kalfsdöner of dönermix, belegd' => 'Turkse pizza kipdöner, <a href="/product/turkse-pizza-kalfsdoner/">kalfsdöner</a> of <a href="/product/turkse-pizza-doner-mix/">dönermix</a>, belegd',
                'Turkse pizza vega, met aubergine, champignons, maïs, olijven, paprika en mozzarella;' => 'Turkse pizza vega, met tomatensaus, aubergine, champignons, maïs, olijven, paprika, ui en mozzarella;',
                'olijven, paprika, ui en mozzarella;' => 'olijven, paprika, ui, knoflookgranulaat en mozzarella;',
            ]),
            ...self::article('wat-is-een-kapsalon', [
                'kapsalon kipfilet, met champignons, paprika, maïs en cheddar;' => 'kapsalon kipfilet, met champignons, ui, paprika, maïs, olijven, cheddar en mozzarella;',
                'kapsalon pizza topping, met kalfsbacon, kalkoenham, pepperoni en salami;' => 'kapsalon pizza topping, met kalfsbacon, kalkoenham, pepperoni, salami, ui, paprika, cheddar en mozzarella;',
            ]),
        ];
    }

    /**
     * @param array<string, string> $texts
     * @return list<TextChange>
     */
    private static function article(string $slug, array $texts): array
    {
        $article = new PostChanges(new KnownPost(PostType::KnowledgeBase->value, $slug));

        return array_map($article->content(...), array_keys($texts), array_values($texts));
    }
}
