<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;

final class OrderChoicesContext
{
    private const string BLANK_TARGET = '_blank';

    /**
     * @return array{
     *     placement: string,
     *     pickup: array{link: array{title: string, url: string, target: string}, type: string, icon_after: string},
     *     delivery: array{link: array{title: string, url: string, target: string}, type: string, icon_after: string}|null,
     *     pickupNote: bool,
     * }|null
     */
    public static function build(): ?array
    {
        $placement = OrderChoicePlacement::current();

        return $placement === null ? null : self::forPlacement($placement);
    }

    /**
     * @return array{
     *     placement: string,
     *     pickup: array{link: array{title: string, url: string, target: string}, type: string, icon_after: string},
     *     delivery: array{link: array{title: string, url: string, target: string}, type: string, icon_after: string}|null,
     *     pickupNote: bool,
     * }
     */
    public static function forOrderBar(): array
    {
        return self::forPlacement(OrderChoicePlacement::current() ?? OrderChoicePlacement::OrderBar);
    }

    /**
     * @return array{
     *     placement: string,
     *     pickup: array{link: array{title: string, url: string, target: string}, type: string, icon_after: string},
     *     delivery: array{link: array{title: string, url: string, target: string}, type: string, icon_after: string}|null,
     *     pickupNote: bool,
     * }
     */
    private static function forPlacement(OrderChoicePlacement $placement): array
    {
        $options = OptionsRepository::instance();
        $deliveryUrl = $options->restaurant()->deliveryUrl();

        return [
            'placement' => $placement->value,
            'pickup' => (new Button(__('Bestel online', 'minomarkt'), $placement->pickupUrl()))->toContext(),
            'delivery' => $deliveryUrl === null ? null : (new Button(
                title: __('Thuisbezorgd', 'minomarkt'),
                url: $deliveryUrl,
                type: ButtonType::Secondary,
                iconAfter: null,
                target: self::BLANK_TARGET,
            ))->toContext(),
            'pickupNote' => $options->shopping()->showsPickupNote(),
        ];
    }
}
