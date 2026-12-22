<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Missing\MissingDish;
use App\ThirdParty\ACF\Base\BaseMenu;
use Timber\MenuItem;

final class FooterContext
{
    private const string MENU = 'footerOne';

    private const string WHATSAPP_ICON = 'whatsapp';

    private const string PHONE_PATTERN = '/^(\d{3})(\d{3})(\d{4})$/';

    /**
     * @return array{links: list<FooterLink>, pizzaUrl: string, status: OpeningStatus|null, phone: string, phoneUrl: string, whatsappUrl: string, partners: list<FooterPartner>}
     */
    public static function build(): array
    {
        $options = OptionsRepository::instance();
        $restaurant = $options->restaurant();

        return [
            'links' => self::links(),
            'pizzaUrl' => MissingDish::Pizza->drawingUrl(),
            'status' => OpeningStatus::build(),
            'phone' => preg_replace(self::PHONE_PATTERN, '$1 $2 $3', $restaurant->phone()) ?? $restaurant->phone(),
            'phoneUrl' => 'tel:' . $restaurant->phone(),
            'whatsappUrl' => self::whatsappUrl($options->raw()),
            'partners' => self::partners($options->raw()),
        ];
    }

    /**
     * @return list<FooterLink>
     */
    private static function links(): array
    {
        $items = (BaseMenu::getMenus()[self::MENU] ?? null)?->get_items() ?? [];

        return array_values(array_map(
            FooterLink::fromMenuItem(...),
            array_filter($items, static fn (mixed $item): bool => $item instanceof MenuItem),
        ));
    }

    /**
     * @param array<string, mixed> $options
     */
    private static function whatsappUrl(array $options): string
    {
        $rows = $options['socials']['socials'] ?? [];
        foreach (is_array($rows) ? $rows : [] as $row) {
            $url = $row['social']['url'] ?? null;
            if (($row['icon'] ?? null) === self::WHATSAPP_ICON && is_string($url)) {
                return $url;
            }
        }

        return '';
    }

    /**
     * @param array<string, mixed> $options
     * @return list<FooterPartner>
     */
    private static function partners(array $options): array
    {
        $footer = $options['footer'] ?? [];
        $ids = $footer['footer_logos'] ?? [];
        if (empty($footer['settings']['show_logos']) || !is_array($ids)) {
            return [];
        }

        return array_values(array_filter(array_map(
            static fn (mixed $id): ?FooterPartner => is_numeric($id) ? FooterPartner::fromId((int) $id) : null,
            $ids,
        )));
    }
}
