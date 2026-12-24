<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Pages\PageLink;

final class OrderChoicesContext
{
    private const string BLANK_TARGET = '_blank';

    /**
     * @return array{placement: string, pickup: PageLink, delivery: PageLink|null}
     */
    public static function forOrderBar(): array
    {
        $placement = OrderChoicePlacement::current() ?? OrderChoicePlacement::OrderBar;
        $deliveryUrl = OptionsRepository::instance()->restaurant()->deliveryUrl();

        return [
            'placement' => $placement->value,
            'pickup' => new PageLink(__('Bestel online', 'minomarkt'), $placement->pickupUrl()),
            'delivery' => $deliveryUrl === null ? null : new PageLink(__('Thuisbezorgd', 'minomarkt'), $deliveryUrl, self::BLANK_TARGET),
        ];
    }
}
