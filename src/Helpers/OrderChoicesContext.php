<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\Woo\WelcomeOffer\WelcomeOffer;
use App\ThirdParty\Woo\WelcomeOffer\WelcomeOfferRepository;

final class OrderChoicesContext
{
    private const string BLANK_TARGET = '_blank';

    /**
     * @return array{
     *     placement: string,
     *     pickup: array{link: array{title: string, url: string, target: string}, type: string, icon_after: string},
     *     delivery: array{link: array{title: string, url: string, target: string}, type: string, icon_after: string}|null,
     *     offer: array{discount: string, terms: list<string>, url: string}|null,
     * }|null
     */
    public static function build(): ?array
    {
        $placement = OrderChoicePlacement::current();
        if ($placement === null) {
            return null;
        }

        $deliveryUrl = OptionsRepository::instance()->restaurant()->deliveryUrl();
        $offer = WelcomeOfferRepository::current();

        return [
            'placement' => $placement->value,
            'pickup' => (new Button(__('Bestel voor afhalen', 'minomarkt'), $placement->pickupUrl()))->toContext(),
            'delivery' => $deliveryUrl === null ? null : (new Button(
                title: __('Laat bezorgen via Thuisbezorgd', 'minomarkt'),
                url: $deliveryUrl,
                type: ButtonType::SecondaryOutline,
                iconAfter: null,
                target: self::BLANK_TARGET,
            ))->toContext(),
            'offer' => $offer === null ? null : self::offer($offer),
        ];
    }

    /**
     * @return array{discount: string, terms: list<string>, url: string}
     */
    private static function offer(WelcomeOffer $offer): array
    {
        $url = $offer->landingPageId > 0 ? get_permalink($offer->landingPageId) : false;

        return [
            'discount' => $offer->discount,
            'terms' => $offer->orderTerms(),
            'url' => is_string($url) ? $url : '',
        ];
    }
}
