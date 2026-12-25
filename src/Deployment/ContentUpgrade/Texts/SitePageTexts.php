<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

use App\Addresses\SitePage;
use App\Core\Content\PostType;
use App\Deployment\ContentUpgrade\PageSettingsStep;

final class SitePageTexts
{
    private const string WELCOME = 'welkom';

    /**
     * @return list<TextChange>
     */
    public static function changes(): array
    {
        $home = self::page((int) get_option('page_on_front'));
        $welcome = new PostChanges(new KnownPost(PostType::Page->value, self::WELCOME));
        $about = self::page(PageSettingsStep::pageId(SitePage::About));
        $menu = self::page(PageSettingsStep::pageId(SitePage::Menu));
        $contact = self::page(PageSettingsStep::pageId(SitePage::Contact));
        $catering = self::page(PageSettingsStep::pageId(SitePage::Catering));
        $shop = self::page(wc_get_page_id('shop'));

        return [
            $home->blockField('<p>Haal je bestelling op bij Mino Markt in De Mare.</p>', '<p>Je eten staat warm klaar bij Mino Grill & Toast, Europaplein 48 in De Mare.</p>'),
            $welcome->blockField('Hier beginnen de meeste klanten.', 'Begin met een van deze gerechten.'),
            $welcome->blockField('Bekijk het hele menu', 'Bekijk het menu'),
            $about->blockField('Perzische en Midden-Oosterse boodschappen, vers halal vlees', 'Turkse en Perzische boodschappen, vers halal vlees'),
            $about->blockField('het assortiment Perzische en Midden-Oosterse producten', 'het assortiment Turkse en Perzische producten'),
            $about->blockField('Bekijk ons menu', 'Bekijk het menu'),
            $about->searchDescription('Maak kennis met Mino Markt in De Mare', 'Maak kennis met Mino Grill & Toast in De Mare'),
            $about->searchDescription('Perzische en Midden-Oosterse boodschappen', 'Turkse en Perzische boodschappen'),
            $menu->blockField('Bij elk gerecht staan de allergenen.', 'De allergenen staan op de pagina van elk gerecht.'),
            $contact->searchTitle('Contact en openingstijden: Mino Markt Alkmaar', 'Contact en openingstijden: Mino Grill & Toast Alkmaar'),
            $catering->searchDescription('bij Mino Markt in Alkmaar', 'bij Mino Grill & Toast in Alkmaar'),
            $shop->blockField('haal je eten op bij Mino Markt in De Mare', 'haal je eten op bij Mino Grill & Toast in De Mare'),
            $shop->blockField('Bij elk gerecht staan de ingrediënten en allergenen.', 'Op de pagina van elk gerecht staan de ingrediënten en allergenen.'),
            $shop->searchDescription('bij Mino Markt in Alkmaar', 'bij Mino Grill & Toast in Alkmaar'),
        ];
    }

    private static function page(int $id): PostChanges
    {
        return new PostChanges(KnownPost::ofId($id));
    }
}
