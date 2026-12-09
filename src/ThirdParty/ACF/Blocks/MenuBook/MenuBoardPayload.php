<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

use App\Core\Config\OptionsRepository;
use App\Core\Config\Section\RestaurantOptions;
use App\Helpers\ResponsiveLogo;
use App\Product\ProductLabel;
use App\Schema\DayOfWeek;

final class MenuBoardPayload
{
    private const int LOGO_WIDTH = 600;

    /**
     * @param array<int, array<string, mixed>> $catalog
     * @param list<MenuDesign> $designs
     * @return array{settings: array<string, mixed>, sections: array<int, array<string, mixed>>, labels: array<string, string>, menus: list<array{id: int, slug: string, title: string, variant: string, values: array<string, list<int>|string|bool|array{url: string, width: int, height: int}|null>}>}
     */
    public static function build(array $catalog, array $designs): array
    {
        return [
            'settings' => self::settings(),
            'sections' => self::mapList($catalog, self::section(...)),
            'labels' => MenuBoardLabel::payload(),
            'menus' => array_map(static fn (MenuDesign $design): array => $design->payload(), $designs),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function settings(): array
    {
        return [
            'logo' => ResponsiveLogo::asset(self::LOGO_WIDTH),
            'address' => self::address(OptionsRepository::instance()->restaurant()),
            'pickupHost' => (string) wp_parse_url(home_url(), PHP_URL_HOST),
            'deliveryService' => RestaurantOptions::DELIVERY_SERVICE,
            'business' => self::business(OptionsRepository::instance()),
        ];
    }

    /**
     * @return array{name: string, phone: string, email: string, street: string, postcode: string, city: string, locality: string, deliveryUrl: string, storePhoto: array{url: string, width: int, height: int}|null, openingHours: list<array{name: string, pickup: bool, days: list<array{weekday: int, open: string, close: string, closed: bool}>}>}
     */
    private static function business(OptionsRepository $options): array
    {
        $restaurant = $options->restaurant();

        return [
            'name' => html_entity_decode(get_bloginfo('name'), ENT_QUOTES | ENT_HTML5),
            'phone' => $restaurant->phone(),
            'email' => $restaurant->email(),
            'street' => $restaurant->streetAddress(),
            'postcode' => $restaurant->postcode(),
            'city' => $restaurant->city(),
            'locality' => $restaurant->locality(),
            'deliveryUrl' => $restaurant->deliveryUrl() ?? '',
            'storePhoto' => MenuImage::fromField($restaurant->photoId()),
            'openingHours' => self::openingHours($options->openingTimesRaw()),
        ];
    }

    /**
     * @param array<int, array<string, mixed>> $groups
     * @return list<array{name: string, pickup: bool, days: list<array{weekday: int, open: string, close: string, closed: bool}>}>
     */
    private static function openingHours(array $groups): array
    {
        $hours = [];
        foreach ($groups as $group) {
            $days = [];
            foreach (is_array($group['days'] ?? null) ? $group['days'] : [] as $day) {
                if (!is_array($day)) {
                    continue;
                }
                $key = (string) ($day['day'] ?? '');
                $weekday = DayOfWeek::fromDutchKey($key);
                if ($weekday === null) {
                    error_log(sprintf('[Mino MenuBoard] Skipping opening day with unknown key "%s"', $key));

                    continue;
                }
                $days[] = [
                    'weekday' => $weekday->isoNumber(),
                    'open' => (string) ($day['open'] ?? ''),
                    'close' => (string) ($day['close'] ?? ''),
                    'closed' => (bool) ($day['closed'] ?? false),
                ];
            }
            usort($days, static fn (array $a, array $b): int => $a['weekday'] <=> $b['weekday']);
            $hours[] = [
                'name' => (string) ($group['name'] ?? ''),
                'pickup' => !empty($group['is_pickup_hours']),
                'days' => $days,
            ];
        }

        return $hours;
    }

    /**
     * @param array<string, mixed> $section
     * @return array<string, mixed>
     */
    private static function section(array $section): array
    {
        return [
            'id' => (int) ($section['id'] ?? 0),
            'name' => (string) ($section['name'] ?? ''),
            'description' => (string) ($section['description'] ?? ''),
            'hasChildren' => (bool) ($section['has_children'] ?? false),
            'isTall' => (bool) ($section['is_tall'] ?? false),
            'subsections' => self::mapList($section['subsections'] ?? null, self::subsection(...)),
        ];
    }

    /**
     * @param array<string, mixed> $subsection
     * @return array<string, mixed>
     */
    private static function subsection(array $subsection): array
    {
        return [
            'id' => (int) ($subsection['id'] ?? 0),
            'name' => (string) ($subsection['name'] ?? ''),
            'description' => (string) ($subsection['description'] ?? ''),
            'image' => MenuImage::fromField($subsection['image'] ?? null),
            'metaOptions' => is_array($subsection['meta_options'] ?? null) ? $subsection['meta_options'] : [],
            'products' => self::mapList($subsection['products'] ?? null, self::product(...)),
        ];
    }

    /**
     * @param array<string, mixed> $product
     * @return array<string, mixed>
     */
    private static function product(array $product): array
    {
        return [
            'id' => (int) ($product['id'] ?? 0),
            'title' => (string) ($product['title'] ?? ''),
            'price' => (string) ($product['price'] ?? ''),
            'ingredients' => (string) ($product['ingredients'] ?? ''),
            'allergens' => (string) ($product['allergens'] ?? ''),
            'toppings' => is_array($product['toppings'] ?? null) ? $product['toppings'] : [],
            'labels' => self::labelValues($product['labels'] ?? null),
            'optionGroups' => is_array($product['option_groups'] ?? null) ? $product['option_groups'] : [],
            'image' => MenuImage::fromField($product['image'] ?? null),
        ];
    }

    /**
     * @return list<string>
     */
    private static function labelValues(mixed $labels): array
    {
        if (!is_array($labels)) {
            return [];
        }

        return array_values(array_map(
            static fn (ProductLabel $label): string => $label->value,
            array_filter($labels, static fn (mixed $label): bool => $label instanceof ProductLabel),
        ));
    }

    private static function address(RestaurantOptions $restaurant): string
    {
        return implode(', ', array_filter([$restaurant->streetAddress(), $restaurant->city()]));
    }

    /**
     * @param mixed $value
     * @param callable(array<string, mixed>): array<string, mixed> $mapper
     * @return array<int, array<string, mixed>>
     */
    private static function mapList(mixed $value, callable $mapper): array
    {
        if (!is_array($value)) {
            return [];
        }

        $out = [];
        foreach ($value as $item) {
            if (is_array($item)) {
                $out[] = $mapper($item);
            }
        }

        return $out;
    }
}
