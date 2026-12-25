<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

use App\ThirdParty\ACF\PostTypes\PostTypeBundle;
use App\ThirdParty\Bundle\Bundle;

final class PackageTexts
{
    /**
     * @return list<TextChange>
     */
    public static function changes(): array
    {
        return [
            self::field('familie-pizza-pakket', 'subtitle', '2 pizza\'s, patat en 2 dranken', '2 pizza’s, patat en 2 dranken'),
            self::field('familie-pizza-pakket', 'description', 'Twee klassieke pizza\'s met patat en twee dranken. Lekker voor het hele gezin.', 'Twee klassieke pizza’s met patat en twee dranken. Lekker voor het hele gezin.'),
            self::field('familie-pizza-pakket', '_wds_metadesc', 'Twee klassieke pizza\'s met patat en twee dranken. Lekker voor het hele gezin. Afhalen bij Mino Markt in Alkmaar.', 'Twee klassieke pizza’s met patat en twee dranken. Lekker voor het hele gezin. Afhalen bij Mino Grill & Toast in Alkmaar.'),
            ...self::name('kapsalon-deal-voor-2', 'Kapsalon Deal voor 2', 'Kapsalondeal voor 2'),
            self::field('kapsalon-deal-voor-2', '_wds_title', 'Kapsalon Deal voor 2: Mino Grill & Toast Alkmaar', 'Kapsalondeal voor 2: Mino Grill & Toast Alkmaar'),
            self::field('kapsalon-deal-voor-2', '_wds_metadesc', 'Een kapsalon kipdöner en een kapsalon kalfsdöner met twee dranken. Ideaal om samen te delen. Afhalen bij Mino Markt in Alkmaar.', 'Een kapsalon kipdöner en een kapsalon kalfsdöner met twee dranken. Ideaal om samen te delen. Afhalen bij Mino Grill & Toast in Alkmaar.'),
            ...self::name('doner-wrap-combo', 'Broodjescombo voor 2', 'Wrapcombo voor 2'),
            self::field('doner-wrap-combo', 'subtitle', '2 broodjes, patat en 2 dranken', '2 wraps of broodjes, patat en 2 dranken'),
            self::field('doner-wrap-combo', 'description', 'Een broodje kipdöner en een broodje lamsshoarma, met twee keer patat en twee dranken.', 'Een wrap of broodje kipdöner en een wrap of broodje lamsshoarma, met twee keer patat en twee dranken.'),
            self::field('doner-wrap-combo', '_wds_title', 'Broodjescombo voor 2: Mino Grill & Toast Alkmaar', 'Wrapcombo voor 2: Mino Grill & Toast Alkmaar'),
            self::field('doner-wrap-combo', '_wds_metadesc', 'Een broodje kipdöner en een broodje lamsshoarma, met twee keer patat en twee dranken. Afhalen bij Mino Markt in Alkmaar.', 'Een wrap of broodje kipdöner en een wrap of broodje lamsshoarma, met twee keer patat en twee dranken. Afhalen bij Mino Grill & Toast in Alkmaar.'),
            self::field('schotel-menu-deluxe', 'subtitle', 'Mino mix schotel, Griekse salade en ayran', 'Mino mixschotel, Griekse salade en ayran'),
            self::field('schotel-menu-deluxe', 'description', 'Een Mino mix schotel met Griekse salade en een ayran.', 'Een Mino mixschotel met Griekse salade en een ayran.'),
            self::field('schotel-menu-deluxe', '_wds_metadesc', 'Een Mino mix schotel met Griekse salade en een ayran. Afhalen bij Mino Markt in Alkmaar.', 'Een Mino mixschotel met Griekse salade en een ayran. Afhalen bij Mino Grill & Toast in Alkmaar.'),
            self::field('turkse-pizza-deal-voor-2', 'subtitle', '2 Turkse pizza\'s en 2 dranken', '2 Turkse pizza’s en 2 dranken'),
            self::field('turkse-pizza-deal-voor-2', '_wds_metadesc', 'Een Turkse pizza kalfsdöner en een Turkse pizza kipdöner met twee dranken. Afhalen bij Mino Markt in Alkmaar.', 'Een Turkse pizza kalfsdöner en een Turkse pizza kipdöner met twee dranken. Afhalen bij Mino Grill & Toast in Alkmaar.'),
            ...self::name('kapsalon-maaltijddeal', 'Kapsalon Maaltijddeal', 'Maaltijddeal met kapsalon'),
            self::field('kapsalon-maaltijddeal', '_wds_title', 'Kapsalon Maaltijddeal: Mino Grill & Toast Alkmaar', 'Maaltijddeal met kapsalon: Mino Grill & Toast Alkmaar'),
            self::field('kapsalon-maaltijddeal', '_wds_metadesc', 'Een kapsalon kipdöner met patat en een drank. Afhalen bij Mino Markt in Alkmaar.', 'Een kapsalon kipdöner met patat en een drank. Afhalen bij Mino Grill & Toast in Alkmaar.'),
            self::field('snackbox', '_wds_metadesc', 'Chicken wings, kipnuggets en patat oorlog met twee dranken. Om te delen. Afhalen bij Mino Markt in Alkmaar.', 'Chicken wings, kipnuggets en patat oorlog met twee dranken. Om te delen. Afhalen bij Mino Grill & Toast in Alkmaar.'),
            self::field('gezinspakket', 'subtitle', '2 kapsalons, 2 Turkse pizza\'s, 4 dranken en baklava', '2 kapsalons, 2 Turkse pizza’s, 4 dranken en baklava'),
            self::field('gezinspakket', 'description', 'Twee kapsalons kipdöner, twee Turkse pizza\'s kalfsdöner, vier dranken en baklava toe.', 'Twee kapsalons kipdöner, twee Turkse pizza’s kalfsdöner, vier dranken en baklava toe.'),
            self::field('gezinspakket', '_wds_metadesc', 'Twee kapsalons kipdöner, twee Turkse pizza\'s kalfsdöner, vier dranken en baklava toe. Afhalen bij Mino Markt in Alkmaar.', 'Twee kapsalons kipdöner, twee Turkse pizza’s kalfsdöner, vier dranken en baklava toe. Afhalen bij Mino Grill & Toast in Alkmaar.'),
            ...self::name('dessert-deal', 'Dessert Deal', 'Dessertdeal'),
            self::field('dessert-deal', 'subtitle', 'Kipdöner schotel, baklava en een drank', 'Kipdönerschotel, baklava en een drank'),
            self::field('dessert-deal', 'description', 'Een kipdöner schotel met twee porties baklava en een drank.', 'Een kipdönerschotel met twee porties baklava en een drank.'),
            self::field('dessert-deal', '_wds_title', 'Dessert Deal: Mino Grill & Toast Alkmaar', 'Dessertdeal: Mino Grill & Toast Alkmaar'),
            self::field('dessert-deal', '_wds_metadesc', 'Een kipdöner schotel met twee porties baklava en een drank. Afhalen bij Mino Markt in Alkmaar.', 'Een kipdönerschotel met twee porties baklava en een drank. Afhalen bij Mino Grill & Toast in Alkmaar.'),
            self::field('maaltijddeal-voor-1-persoon', '_wds_metadesc', 'Een Pizza Margherita met patat en een Coca-Cola. Lekker voor één persoon. Afhalen bij Mino Markt in Alkmaar.', 'Een Pizza Margherita met patat en een Coca-Cola. Lekker voor één persoon. Afhalen bij Mino Grill & Toast in Alkmaar.'),
            self::field('maaltijddeal-voor-2-personen', 'description', 'Een Pizza Hawaï en een Turkse pizza met twee Coca-Cola. Lekker om samen te delen.', 'Een Pizza Hawaï en een Turkse pizza met twee blikjes Coca-Cola. Lekker om samen te delen.'),
            self::field('maaltijddeal-voor-2-personen', '_wds_metadesc', 'Een Pizza Hawaï en een Turkse pizza met twee Coca-Cola. Lekker om samen te delen. Afhalen bij Mino Markt in Alkmaar.', 'Een Pizza Hawaï en een Turkse pizza met twee blikjes Coca-Cola. Lekker om samen te delen. Afhalen bij Mino Grill & Toast in Alkmaar.'),
            self::field('maaltijddeal-voor-3-personen', 'description', 'Een Mino King Kebab Special, een Turkse pizza kalfsdöner, een kapsalon kipdöner, chicken wings en drie Coca-Cola. Genoeg voor drie personen.', 'Een Mino King Kebab Special, een Turkse pizza kalfsdöner, een kapsalon kipdöner, chicken wings en drie blikjes Coca-Cola. Genoeg voor drie personen.'),
            self::field('maaltijddeal-voor-3-personen', '_wds_metadesc', 'Een Mino King Kebab Special, een Turkse pizza kalfsdöner, een kapsalon kipdöner, chicken wings en drie Coca-Cola. Genoeg voor drie personen. Afhalen bij Mino Markt in Alkmaar.', 'Een Mino King Kebab Special, een Turkse pizza kalfsdöner, een kapsalon kipdöner, chicken wings en drie blikjes Coca-Cola. Genoeg voor drie personen. Afhalen bij Mino Grill & Toast in Alkmaar.'),
        ];
    }

    /**
     * @return list<TextChange>
     */
    private static function name(string $slug, string $old, string $new): array
    {
        return [
            TextChange::whole(new PostText(self::package($slug), PostField::Title), $old, $new),
            TextChange::whole(new PhotoAltText(self::package($slug), '_thumbnail_id'), $old, $new),
            TextChange::whole(new PhotoAltText(self::package($slug), PostTypeBundle::SQUARE_IMAGE), $old, $new),
        ];
    }

    private static function field(string $slug, string $key, string $old, string $new): TextChange
    {
        return TextChange::whole(new PostMetaText(self::package($slug), $key), $old, $new);
    }

    private static function package(string $slug): KnownPost
    {
        return new KnownPost(Bundle::POST_TYPE, $slug);
    }
}
