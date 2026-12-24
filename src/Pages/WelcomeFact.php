<?php

declare(strict_types=1);

namespace App\Pages;

use App\Core\Config\OptionsRepository;
use App\Core\Config\Section\RestaurantOptions;
use App\Helpers\ContactChannels;
use App\Shop\ShopFact;

final readonly class WelcomeFact
{
    private function __construct(
        public string $label,
        public string $before,
        public ?PageLink $link = null,
        public string $after = '',
        public bool $isDelivery = false,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function all(): array
    {
        $restaurant = OptionsRepository::instance()->restaurant();
        $channels = ContactChannels::current();
        $phone = new PageLink($channels->phone, $channels->phoneUrl);
        $delivery = new PageLink(RestaurantOptions::DELIVERY_SERVICE, $restaurant->deliveryUrl() ?? '', '_blank');

        return array_map(static fn (ShopFact $fact): self => match (true) {
            $fact->value === $restaurant->phone() => new self($fact->label, '', $phone),
            $delivery->url !== '' && str_contains($fact->value, $delivery->title) => self::linked($fact, $delivery),
            default => new self($fact->label, $fact->value),
        }, ShopFact::practical());
    }

    private static function linked(ShopFact $fact, PageLink $delivery): self
    {
        [$before, $after] = explode(RestaurantOptions::DELIVERY_SERVICE, $fact->value, 2);

        return new self($fact->label, $before, $delivery, $after, true);
    }
}
