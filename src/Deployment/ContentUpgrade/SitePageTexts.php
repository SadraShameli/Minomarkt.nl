<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade;

use App\Addresses\SitePage;
use App\Core\Content\PostStatus;
use App\Core\Content\PostType;
use App\ThirdParty\Bundle\Bundle;

final class SitePageTexts
{
    private const string WELCOME = 'welkom';

    /**
     * @return list<PostTexts>
     */
    public static function all(): array
    {
        return [
            new PostTexts(
                (int) get_option('page_on_front'),
                TextChange::block('<p>Haal je bestelling op bij Mino Markt in De Mare.</p>', '<p>Je eten staat warm klaar bij Mino Grill & Toast, Europaplein 48 in De Mare.</p>'),
            ),
            new PostTexts(
                get_page_by_path(self::WELCOME, OBJECT, PostType::Page->value)->ID ?? 0,
                TextChange::block('Hier beginnen de meeste klanten.', 'Begin met een van deze gerechten.'),
                TextChange::block('Bekijk het hele menu', 'Bekijk het menu'),
            ),
            new PostTexts(
                PageSettingsStep::pageId(SitePage::About),
                TextChange::block('Perzische en Midden-Oosterse boodschappen, vers halal vlees', 'Turkse en Perzische boodschappen, vers halal vlees'),
                TextChange::block('het assortiment Perzische en Midden-Oosterse producten', 'het assortiment Turkse en Perzische producten'),
                TextChange::block('Bekijk ons menu', 'Bekijk het menu'),
                TextChange::searchDescription('Maak kennis met Mino Markt in De Mare', 'Maak kennis met Mino Grill & Toast in De Mare'),
                TextChange::searchDescription('Perzische en Midden-Oosterse boodschappen', 'Turkse en Perzische boodschappen'),
            ),
            new PostTexts(
                PageSettingsStep::pageId(SitePage::Menu),
                TextChange::block('Bij elk gerecht staan de allergenen.', 'De allergenen staan op de pagina van elk gerecht.'),
            ),
            new PostTexts(
                PageSettingsStep::pageId(SitePage::Contact),
                TextChange::searchTitle('Contact en openingstijden: Mino Markt Alkmaar', 'Contact en openingstijden: Mino Grill & Toast Alkmaar'),
            ),
            new PostTexts(
                PageSettingsStep::pageId(SitePage::Catering),
                TextChange::searchDescription('bij Mino Markt in Alkmaar', 'bij Mino Grill & Toast in Alkmaar'),
            ),
            new PostTexts(
                wc_get_page_id('shop'),
                TextChange::block('haal je eten op bij Mino Markt in De Mare', 'haal je eten op bij Mino Grill & Toast in De Mare'),
                TextChange::block('Bij elk gerecht staan de ingrediënten en allergenen.', 'Op de pagina van elk gerecht staan de ingrediënten en allergenen.'),
                TextChange::searchDescription('bij Mino Markt in Alkmaar', 'bij Mino Grill & Toast in Alkmaar'),
            ),
            ...self::packages(),
        ];
    }

    /**
     * @return list<PostTexts>
     */
    private static function packages(): array
    {
        $ids = get_posts(['post_type' => Bundle::POST_TYPE, 'post_status' => PostStatus::Publish->value, 'posts_per_page' => -1, 'fields' => 'ids']);

        return array_map(
            static fn (int $id): PostTexts => new PostTexts($id, TextChange::searchDescription('Afhalen bij Mino Markt in Alkmaar', 'Afhalen bij Mino Grill & Toast in Alkmaar')),
            array_values(array_filter($ids, is_int(...))),
        );
    }
}
