<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Editor;

use App\Core\StorefrontPage;
use App\ThirdParty\ACF\Blocks\BlockCounter;
use App\ThirdParty\ACF\Blocks\BlockForm;
use App\ThirdParty\ACF\Blocks\BlockImageGrid;
use App\ThirdParty\ACF\Blocks\BlockProductSelection;
use App\ThirdParty\ACF\Blocks\BlockShopHero;
use App\ThirdParty\ACF\Blocks\BlockSplitContent;
use App\ThirdParty\ACF\Blocks\BlockSplitIcon;

final class FieldNotes
{
    private const string PHOTO_IN_SEARCH = 'Staat niet op de pagina zelf. Het is het plaatje van deze pagina in de zoekfunctie van de site.';

    /**
     * @return array<string, string>
     */
    public static function on(?StorefrontPage $page): array
    {
        return match ($page) {
            StorefrontPage::Home => [
                BlockShopHero::fieldKey('title') => 'Niet zichtbaar op de homepage. Google en schermlezers lezen deze kop wel.',
                BlockShopHero::fieldKey('image') => self::PHOTO_IN_SEARCH,
                BlockProductSelection::fieldKey('selected_products') => 'De groep Favorieten, bovenaan de homepage. Sleep de gerechten in de gewenste volgorde. Alleen zichtbare gerechten die op voorraad zijn staan erin.',
                BlockProductSelection::fieldKey('button') => 'De link onder de gerechten bovenaan de homepage.',
                BlockImageGrid::fieldKey('title') => 'Dit hele blok staat niet op de homepage. Alleen de zoekfunctie van de site leest deze titel, de tekst en de namen van de links.',
                BlockSplitContent::fieldKey('title') => 'De kop van het deel over catering op de homepage.',
                BlockSplitContent::fieldKey('button') => 'De knop van het deel over catering. Laat de link naar de cateringpagina gaan: daaraan herkent de homepage dit deel.',
                BlockSplitContent::fieldKey('description') => 'Gewone tekst op de homepage, zonder opmaak. Bij catering: de tekst onder de kop. Bij onze winkel: deze tekst komt na de zin met het adres, die de site zelf maakt. Leeg: er staat geen tekst.',
                BlockSplitContent::fieldKey('image') => 'De grote foto van dit deel van de homepage. Leeg: geen foto, dan gebruikt de tekst de hele breedte.',
                BlockCounter::fieldKey('items') => 'Alleen het cijfer waarbij Google in de tekst staat komt op de homepage, met de sterren boven de beoordelingen.',
            ],
            StorefrontPage::Catering => [
                BlockShopHero::fieldKey('image') => self::PHOTO_IN_SEARCH,
                BlockShopHero::fieldKey('buttons') => 'De knop met de link #aanvragen is de knop van het kleine formulier bovenaan. De andere knop staat onder de tekst.',
                BlockForm::fieldKey('description') => 'Schrijf drie zinnen. De eerste twee staan als stappen onder het formulier, de derde staat onder de kop. Bij meer of minder zinnen staat alles onder de kop.',
            ],
            StorefrontPage::Contact => [
                BlockShopHero::fieldKey('image') => self::PHOTO_IN_SEARCH,
                BlockShopHero::fieldKey('buttons') => 'De tekst van de belknop staat op het vak met het telefoonnummer. De andere knop staat onder de vakken.',
            ],
            StorefrontPage::Menu => [
                BlockShopHero::fieldKey('image') => self::PHOTO_IN_SEARCH,
                BlockSplitIcon::fieldKey('icons_icon') => 'Bepaalt welke tekening erbij staat: map pin is een tas, info is graan, user is een schaal.',
            ],
            StorefrontPage::Welcome => [
                BlockShopHero::fieldKey('image') => 'Staat lager op de pagina, naast de praktische informatie.',
            ],
            StorefrontPage::KnowledgeBase => [
                BlockShopHero::fieldKey('image') => self::PHOTO_IN_SEARCH,
                BlockShopHero::fieldKey('buttons') => 'Staan als link onder de artikelen.',
            ],
            default => [],
        };
    }
}
