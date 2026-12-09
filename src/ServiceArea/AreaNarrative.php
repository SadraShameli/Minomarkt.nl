<?php

declare(strict_types=1);

namespace App\ServiceArea;

use App\Helpers\HtmlText;

final readonly class AreaNarrative
{
    private const float NEARBY_KM = 1.0;

    public const int NEIGHBOUR_COUNT = 3;

    public function __construct(private ServiceArea $area)
    {
    }

    public function documentTitle(): string
    {
        return $this->pick('title', [
            __('Pizza, döner en kapsalon afhalen in %s', 'minomarkt'),
            __('Eten afhalen in %s: pizza, döner en kapsalon', 'minomarkt'),
            __('Halal pizza en döner afhalen in %s', 'minomarkt'),
        ], $this->area->name);
    }

    public function heading(): string
    {
        return sprintf(__('Eten afhalen in %s', 'minomarkt'), $this->area->name);
    }

    public function eyebrow(): string
    {
        if ($this->area->distanceKm === null) {
            return ShopFacts::name();
        }

        return sprintf(__('%1$s · %2$s van %3$s', 'minomarkt'), ShopFacts::name(), self::distanceLabel($this->area->distanceKm), $this->area->name);
    }

    public function intro(): string
    {
        if ($this->area->intro !== '') {
            return $this->area->intro;
        }

        $distance = $this->area->distanceKm;
        if ($distance !== null && $distance < self::NEARBY_KM) {
            return sprintf(
                __('%1$s zit midden in %2$s, in %3$s (%4$s). Bestel je pizza, döner of kapsalon online, kies een afhaalmoment en loop even binnen om je eten warm op te halen.', 'minomarkt'),
                ShopFacts::name(),
                $this->area->name,
                ShopFacts::locality(),
                ShopFacts::street(),
            );
        }

        $km = $distance === null ? '' : self::distanceLabel($distance);
        $variants = $this->area->kind === AreaKind::District ? [
            __('Woon je in %1$s? Dan zit %3$s dichtbij: %4$s ligt op %2$s hemelsbreed. Bestel je pizza, döner of kapsalon online en haal hem warm op.', 'minomarkt'),
            __('Vanuit %1$s haal je je eten snel op bij %3$s in %4$s, op %2$s hemelsbreed. Bestel online, kies je afhaalmoment en je pizza, schotel of kapsalon staat voor je klaar.', 'minomarkt'),
            __('Zin in een halal pizza, een dönerschotel of een kapsalon in %1$s? Bestel online bij %3$s en haal je bestelling op in %4$s, %2$s hemelsbreed bij je vandaan.', 'minomarkt'),
        ] : [
            __('Woon je in %1$s en heb je zin in pizza, döner of een kapsalon? Bestel online bij %3$s en haal je eten op in %4$s in %5$s, op %2$s hemelsbreed van %1$s.', 'minomarkt'),
            __('Vanuit %1$s ben je zo bij %3$s in %4$s, %5$s: %2$s hemelsbreed. Bestel je halal pizza, schotel of kapsalon online, kies een afhaalmoment en haal je eten warm op.', 'minomarkt'),
            __('%3$s bakt pizza\'s, grilt döner en maakt kapsalons voor de hele regio %5$s, ook voor %1$s. Bestel online en haal je eten op in %4$s, %2$s van %1$s.', 'minomarkt'),
        ];

        return $this->pick('intro', $variants, $this->area->name, $km, ShopFacts::name(), ShopFacts::locality(), ShopFacts::city());
    }

    public function metaDescription(): string
    {
        $distance = $this->area->distanceKm;
        $route = $distance === null ? '' : ' ' . sprintf(
            __('Ongeveer %d minuten met de auto.', 'minomarkt'),
            TravelMode::Car->minutes($distance),
        );

        return sprintf(
            __('Halal pizza, döner en kapsalon afhalen vanuit %1$s bij %2$s in %3$s, %4$s.%5$s', 'minomarkt'),
            $this->area->name,
            ShopFacts::name(),
            ShopFacts::locality(),
            ShopFacts::city(),
            $route,
        );
    }

    public function locationSentence(): string
    {
        $distance = $this->area->distanceKm;
        $direction = $this->area->shopDirection;
        if ($distance === null || $direction === null) {
            return '';
        }

        if ($distance < self::NEARBY_KM) {
            return sprintf(
                __('%1$s ligt in %2$s zelf, in %3$s. Vanuit de meeste straten in de wijk loop of fiets je er zo naartoe.', 'minomarkt'),
                ShopFacts::name(),
                $this->area->name,
                ShopFacts::locality(),
            );
        }

        return sprintf(
            __('%1$s ligt ten %2$s van %3$s, op %4$s hemelsbreed. %5$s ben je er in ongeveer %6$d minuten, %7$s in ongeveer %8$d minuten. Dat zijn schattingen: de echte route is meestal iets langer dan de afstand hemelsbreed.', 'minomarkt'),
            ShopFacts::name(),
            $direction->label(),
            $this->area->name,
            self::distanceLabel($distance),
            TravelMode::Car->label(),
            TravelMode::Car->minutes($distance),
            TravelMode::Bike->phrase(),
            TravelMode::Bike->minutes($distance),
        );
    }

    public function residentsSentence(): string
    {
        if ($this->area->residents === null) {
            return '';
        }

        $subject = $this->area->kind === AreaKind::District
            ? sprintf(__('De wijk %s', 'minomarkt'), $this->area->name)
            : $this->area->name;
        $sentence = sprintf(
            __('%1$s telt %2$s inwoners en hoort bij de gemeente %3$s.', 'minomarkt'),
            $subject,
            number_format_i18n($this->area->residents),
            $this->area->municipality,
        );

        return $this->area->residentsYear === null ? $sentence : $sentence . ' ' . sprintf(__('Bron: CBS, stand op 1 januari %d.', 'minomarkt'), $this->area->residentsYear);
    }

    /**
     * @param list<ServiceArea> $neighbours
     */
    public function neighboursSentence(array $neighbours): string
    {
        if ($neighbours === []) {
            return '';
        }

        $parts = array_map(
            fn (ServiceArea $neighbour): string => sprintf('%s (%s)', $neighbour->name, self::distanceLabel($this->area->distanceTo($neighbour))),
            $neighbours,
        );

        return $this->pick('neighbours', [
            __('Het dichtst bij %1$s liggen %2$s. Ook daar halen klanten hun eten bij ons op.', 'minomarkt'),
            __('Rond %1$s liggen %2$s, gemeten hemelsbreed tussen de middelpunten.', 'minomarkt'),
        ], $this->area->name, ShopFacts::list($parts));
    }

    /**
     * @return list<AreaQuestion>
     */
    public function questions(): array
    {
        $name = $this->area->name;
        $distance = $this->area->distanceKm;

        $questions = [AreaQuestion::delivery($this->pick('q-delivery', [
            __('Bezorgen jullie in %s?', 'minomarkt'),
            __('Kan ik eten laten bezorgen in %s?', 'minomarkt'),
        ], $name))];

        if ($distance !== null && $distance >= self::NEARBY_KM) {
            $questions[] = new AreaQuestion(
                $this->pick('q-travel', [
                    __('Hoe lang ben ik onderweg vanuit %s?', 'minomarkt'),
                    __('Hoe ver is het van %1$s naar %2$s?', 'minomarkt'),
                ], $name, ShopFacts::name()),
                HtmlText::paragraph(sprintf(
                    __('Hemelsbreed is het %1$s. %2$s ben je er in ongeveer %3$d minuten, %4$s in ongeveer %5$d minuten. Kies bij het bestellen een afhaalmoment dat past bij je reistijd, dan staat je eten warm klaar.', 'minomarkt'),
                    self::distanceLabel($distance),
                    TravelMode::Car->label(),
                    TravelMode::Car->minutes($distance),
                    TravelMode::Bike->phrase(),
                    TravelMode::Bike->minutes($distance),
                )),
            );
        }

        $questions[] = AreaQuestion::pickupTime();
        $questions[] = AreaQuestion::parking();

        $payment = AreaQuestion::payment();
        if ($payment !== null) {
            $questions[] = $payment;
        }

        $vegetarian = ShopFacts::vegetarianSentence();
        if ($vegetarian !== '') {
            $questions[] = new AreaQuestion(__('Hebben jullie ook vegetarische gerechten?', 'minomarkt'), HtmlText::paragraph($vegetarian));
        }

        return $questions;
    }

    public static function distanceLabel(float $km): string
    {
        if ($km < self::NEARBY_KM) {
            return __('minder dan 1 km', 'minomarkt');
        }

        return sprintf(__('%s km', 'minomarkt'), number_format_i18n($km, 1));
    }

    /**
     * @param non-empty-list<string> $variants
     */
    private function pick(string $key, array $variants, string|int ...$values): string
    {
        $index = crc32($this->area->slug . '|' . $key) % count($variants);

        return sprintf($variants[$index], ...$values);
    }
}
