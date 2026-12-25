<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

use App\Addresses\SitePage;
use App\Deployment\ContentUpgrade\PageSettingsStep;
use App\ThirdParty\ACF\PostTypes\PostTypeMenuDesign;
use App\ThirdParty\ACF\PostTypes\PostTypeOptionGroup;

final class MenuTexts
{
    /** @var list<string> */
    private const array MENUS = ['mino-desktop', 'mino-mobile'];

    /** @var array<string, string> */
    private const array LINKS = [
        'Pizza\'s' => 'Pizza’s',
        'Döner & wraps' => 'Wraps en Turkse pizza’s',
        'Burgers & snacks' => 'Burgers en snacks',
        'Dranken & desserts' => 'Dranken en nagerechten',
        'Deals & pakketten' => 'Pakketten',
        'Contact & openingstijden' => 'Contact en openingstijden',
    ];

    /**
     * @return list<TextChange>
     */
    public static function changes(): array
    {
        $changes = [];
        $menuPage = PageSettingsStep::pageId(SitePage::Menu);
        foreach (self::MENUS as $menu) {
            $changes[] = TextChange::whole(new MenuOverviewText($menu, $menuPage), 'Bekijk het hele menu', 'Bekijk het menu');
            foreach (self::LINKS as $old => $new) {
                $changes[] = TextChange::whole(new MenuItemText($menu, $old), $old, $new);
            }
        }

        return [
            ...$changes,
            ...array_map(self::extras(...), ['extras', 'extras-2', 'extras-3']),
            self::board('creme', 'creme_creme_classic_title', 'Klassieke pizza\'s', 'Klassieke pizza’s'),
            self::board('creme', 'creme_creme_snacks_title', 'Wraps, Turkse pizza & snacks', 'Wraps, Turkse pizza’s en snacks'),
            self::board('tri-fold-a4', 'trifold_trifold_flap_title', 'Wraps & snacks', 'Wraps en snacks'),
            self::board('tri-fold-a4', 'trifold_trifold_left_title', 'Pizza\'s', 'Pizza’s'),
            self::board('tri-fold-a4', 'trifold_trifold_middle_title', 'Meer pizza\'s', 'Meer pizza’s'),
            self::board('grill-menu-a4', 'grillmenu_grillmenu_front_title', 'Pizza\'s & calzones', 'Pizza’s en calzones'),
        ];
    }

    private static function extras(string $slug): TextChange
    {
        return TextChange::whole(new PostMetaText(new KnownPost(PostTypeOptionGroup::$postTypeName, $slug), 'title'), 'Extra\'s', 'Extra’s');
    }

    private static function board(string $slug, string $key, string $old, string $new): TextChange
    {
        return TextChange::whole(new PostMetaText(new KnownPost(PostTypeMenuDesign::$postTypeName, $slug), $key), $old, $new);
    }
}
