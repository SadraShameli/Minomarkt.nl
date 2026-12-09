<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ServiceArea\ShopFacts;

final class PickupSteps
{
    /**
     * @return array<string, mixed>
     */
    public static function block(): array
    {
        return [
            'fields' => [
                'title' => __('Zo werkt afhalen', 'minomarkt'),
                'icons' => [
                    self::step(SvgIcon::Cart, __('1. Kies je gerechten', 'minomarkt'), __('Stel je bestelling samen op het menu: pizza, döner, kapsalon, schotel of een voordelig pakket.', 'minomarkt')),
                    self::step(SvgIcon::Clock, __('2. Kies je afhaalmoment', 'minomarkt'), ShopFacts::pickupWindow()),
                    self::step(SvgIcon::MapPin, __('3. Haal je eten op', 'minomarkt'), sprintf(__('Je eten staat warm klaar in %s.', 'minomarkt'), ShopFacts::location()) . ' ' . ShopFacts::parkingSentence()),
                ],
            ],
            'blockLayout' => BlockSpacing::VERTICAL,
        ];
    }

    /**
     * @return array{icon: string, title: string, content: string}
     */
    private static function step(SvgIcon $icon, string $title, string $text): array
    {
        return ['icon' => $icon->value, 'title' => $title, 'content' => HtmlText::paragraph($text)];
    }
}
