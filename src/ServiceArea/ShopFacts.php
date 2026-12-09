<?php

declare(strict_types=1);

namespace App\ServiceArea;

use App\Core\Config\OptionsRepository;
use App\Core\Config\Section\RestaurantOptions;
use App\Product\DietProducts;
use App\Schema\RestrictedDiet;

final class ShopFacts
{
    private const int VEGETARIAN_EXAMPLES = 3;

    private const string GOOGLE_MAPS_SEARCH_URL = 'https://www.google.com/maps/search/?';

    /** @var list<string> */
    private const array MESSAGING_HOSTS = ['api.whatsapp.com', 'wa.me', 'whatsapp.com', 'www.whatsapp.com'];

    private static ?string $locality = null;

    public static function name(): string
    {
        return html_entity_decode((string) get_bloginfo('name'), ENT_QUOTES | ENT_HTML5);
    }

    /**
     * @return list<string>
     */
    public static function alternateNames(): array
    {
        $names = [];
        foreach ([...BrandName::values(), ...OptionsRepository::instance()->restaurant()->alternateNames()] as $name) {
            if ($name !== '' && $name !== self::name()) {
                $names[$name] = $name;
            }
        }

        return array_values($names);
    }

    public static function summary(): string
    {
        return sprintf(
            __('%1$s in %2$s, %3$s: halal pizza\'s, burgers en kapsalons om af te halen, en een Turkse en Perzische supermarkt en toko met een halal slager.', 'minomarkt'),
            self::name(),
            self::locality(),
            self::city(),
        );
    }

    /**
     * @return list<string>
     */
    public static function profileUrls(): array
    {
        $restaurant = OptionsRepository::instance()->restaurant();
        $urls = [];
        foreach ([...$restaurant->socialUrls(), $restaurant->deliveryUrl(), self::googleMapsUrl()] as $url) {
            if ($url !== null && !self::isMessagingLink($url)) {
                $urls[$url] = $url;
            }
        }

        return array_values($urls);
    }

    /**
     * @return list<string>
     */
    public static function servedAreas(): array
    {
        $areas = [];
        foreach ([OptionsRepository::instance()->restaurant()->areaServed(), ...ServiceAreaDirectory::townNames()] as $name) {
            if ($name !== '') {
                $areas[$name] = $name;
            }
        }

        return array_values($areas);
    }

    private static function isMessagingLink(string $url): bool
    {
        $host = parse_url($url, PHP_URL_HOST);

        return is_string($host) && in_array(strtolower($host), self::MESSAGING_HOSTS, true);
    }

    public static function googleMapsUrl(): ?string
    {
        $api = OptionsRepository::instance()->api();
        $placeId = $api->googleMapsPlaceId();
        if ($placeId === '') {
            return null;
        }

        $placeName = $api->googleMapsPlaceName();

        return self::GOOGLE_MAPS_SEARCH_URL . http_build_query([
            'api' => 1,
            'query' => $placeName !== '' ? $placeName : self::name(),
            'query_place_id' => $placeId,
        ]);
    }

    public static function address(): string
    {
        $restaurant = OptionsRepository::instance()->restaurant();

        return trim(sprintf('%s, %s %s', $restaurant->streetAddress(), $restaurant->postcode(), $restaurant->city()), ', ');
    }

    public static function street(): string
    {
        return OptionsRepository::instance()->restaurant()->streetAddress();
    }

    public static function city(): string
    {
        return OptionsRepository::instance()->restaurant()->city();
    }

    public static function locality(): string
    {
        if (self::$locality !== null) {
            return self::$locality;
        }

        $locality = OptionsRepository::instance()->restaurant()->locality();
        if ($locality === '') {
            error_log('[Mino ShopFacts] Restaurant locality option is empty; using the city name instead');
            $locality = self::city();
        }

        return self::$locality = $locality;
    }

    public static function location(): string
    {
        return sprintf('%s, %s', self::locality(), self::address());
    }

    public static function pickupWindow(): string
    {
        $pickup = OptionsRepository::instance()->pickup();

        return sprintf(
            __('Je kiest bij het afrekenen een afhaalmoment in blokken van %1$d minuten, op zijn vroegst %2$d minuten na je bestelling en tot %3$d dagen vooruit.', 'minomarkt'),
            $pickup->slotDurationMinutes(),
            $pickup->leadTimeMinutes(),
            $pickup->advanceDaysVisible(),
        );
    }

    public static function parkingSentence(): string
    {
        return sprintf(__('Parkeren is gratis bij %s.', 'minomarkt'), self::locality());
    }

    public static function pickupOnlySentence(): string
    {
        return sprintf(
            __('%1$s bezorgt niet zelf. Je bestelt online en haalt je eten op in %2$s.', 'minomarkt'),
            self::name(),
            self::location(),
        );
    }

    public static function deliverySentence(): ?string
    {
        if (OptionsRepository::instance()->restaurant()->deliveryUrl() === null) {
            return null;
        }

        return sprintf(__('Liever laten bezorgen? Kijk dan op %s of jouw adres in het bezorggebied ligt.', 'minomarkt'), RestaurantOptions::DELIVERY_SERVICE);
    }

    /**
     * @return list<string>
     */
    public static function paymentMethods(): array
    {
        if (!function_exists('WC')) {
            return [];
        }

        $titles = [];
        foreach (WC()->payment_gateways()->get_available_payment_gateways() as $gateway) {
            $title = trim(wp_strip_all_tags($gateway->get_title()));
            if ($title !== '') {
                $titles[] = $title;
            }
        }

        return $titles;
    }

    public static function menuUrl(): string
    {
        $menuPageId = OptionsRepository::instance()->restaurant()->menuPageId();
        $url = $menuPageId > 0 ? get_permalink($menuPageId) : false;
        if (is_string($url)) {
            return $url;
        }

        return self::shopUrl();
    }

    public static function shopUrl(): string
    {
        $shopUrl = function_exists('wc_get_page_permalink') ? wc_get_page_permalink('shop') : '';

        return $shopUrl !== '' ? $shopUrl : home_url('/');
    }

    public static function vegetarianSentence(): string
    {
        $diet = RestrictedDiet::VEGETARIAN;
        $count = DietProducts::count($diet);
        if ($count === 0) {
            return '';
        }

        return sprintf(
            __('Ja, op het menu staan %1$d vegetarische gerechten, zoals %2$s.', 'minomarkt'),
            $count,
            self::list(DietProducts::names($diet, self::VEGETARIAN_EXAMPLES)),
        );
    }

    /**
     * @param list<string> $items
     */
    public static function list(array $items): string
    {
        if (count($items) < 2) {
            return implode('', $items);
        }

        $last = array_pop($items);

        return sprintf(__('%1$s en %2$s', 'minomarkt'), implode(', ', $items), $last);
    }
}
