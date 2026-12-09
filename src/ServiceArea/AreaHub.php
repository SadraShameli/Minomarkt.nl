<?php

declare(strict_types=1);

namespace App\ServiceArea;

use App\Helpers\HtmlText;
use App\ThirdParty\ACF\PostTypes\PostTypeServiceArea;

final class AreaHub
{
    public static function url(): string
    {
        $url = get_post_type_archive_link(PostTypeServiceArea::$postTypeName);

        return is_string($url) ? $url : '';
    }

    public static function documentTitle(): string
    {
        return sprintf(__('Eten afhalen in %s en omgeving', 'minomarkt'), ShopFacts::city());
    }

    public static function intro(): string
    {
        return sprintf(
            __('Halal pizza\'s, döner, kapsalons en schotels om af te halen in %1$s, %2$s. Klanten uit heel %2$s en de dorpen eromheen bestellen online en halen hun eten warm op. Kies hieronder je wijk of woonplaats voor de afstand, reistijd en praktische informatie.', 'minomarkt'),
            ShopFacts::locality(),
            ShopFacts::city(),
        );
    }

    public static function metaDescription(): string
    {
        return sprintf(
            __('Eten afhalen in %1$s en omgeving bij %2$s in %3$s. Afstand en reistijd vanuit %4$d wijken en plaatsen, openingstijden en zo werkt bestellen.', 'minomarkt'),
            ShopFacts::city(),
            ShopFacts::name(),
            ShopFacts::locality(),
            count(ServiceAreaDirectory::all()),
        );
    }

    /**
     * @return list<AreaQuestion>
     */
    public static function questions(): array
    {
        $questions = [];

        $towns = ServiceAreaDirectory::townNames();
        if ($towns !== []) {
            $questions[] = new AreaQuestion(
                __('Uit welke plaatsen halen klanten hun eten bij jullie op?', 'minomarkt'),
                HtmlText::paragraph(sprintf(__('Uit alle wijken van %1$s en uit plaatsen in de buurt, zoals %2$s.', 'minomarkt'), ShopFacts::city(), ShopFacts::list($towns))),
            );
        }

        $questions[] = AreaQuestion::pickupTime();
        $questions[] = AreaQuestion::delivery(__('Bezorgen jullie ook?', 'minomarkt'));
        $questions[] = AreaQuestion::parking();

        $payment = AreaQuestion::payment();
        if ($payment !== null) {
            $questions[] = $payment;
        }

        return $questions;
    }
}
