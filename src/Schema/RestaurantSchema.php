<?php

declare(strict_types=1);

namespace App\Schema;

use App\Core\Config\Section\RestaurantOptions;
use App\Helpers\OpeningHours;
use App\ServiceArea\ShopFacts;

final class RestaurantSchema extends LocalBusinessSchema
{
    private const string PICKUP_DELIVERY = 'http://purl.org/goodrelations/v1#DeliveryModePickUp';

    /** @var list<string> */
    private const array ORDER_PLATFORMS = [
        'https://schema.org/DesktopWebPlatform',
        'https://schema.org/MobileWebPlatform',
    ];

    public function __construct(
        RestaurantOptions $options,
        private readonly ?string $menuNodeId = null,
    ) {
        parent::__construct($options);
    }

    protected function node(): SchemaNode
    {
        return SchemaNode::Restaurant;
    }

    protected function days(): array
    {
        return OpeningHours::pickupDays();
    }

    protected function details(): array
    {
        $logo = $this->imageUrl($this->options->logoId());

        return [
            'name' => ShopFacts::name(),
            'alternateName' => ShopFacts::alternateNames(),
            'description' => ShopFacts::summary(),
            'url' => trailingslashit((string) home_url('/')),
            'image' => $this->imageUrl($this->options->photoId()) ?? $logo,
            'logo' => $logo,
            'servesCuisine' => $this->options->servesCuisine(),
            'priceRange' => $this->options->priceRange(),
            'paymentAccepted' => $this->options->paymentMethods(),
            'currenciesAccepted' => get_woocommerce_currency(),
            'acceptsReservations' => $this->options->acceptsReservations(),
            'areaServed' => ShopFacts::servedAreas(),
            'sameAs' => ShopFacts::profileUrls(),
            'hasMap' => ShopFacts::googleMapsUrl(),
            'hasMenu' => $this->hasMenu(),
            'potentialAction' => $this->orderAction(),
        ];
    }

    /**
     * @return array<string, string>|string
     */
    private function hasMenu(): array|string
    {
        if ($this->menuNodeId !== null && $this->menuNodeId !== '') {
            return ['@id' => $this->menuNodeId];
        }

        return ShopFacts::menuUrl();
    }

    /**
     * @return array<string, mixed>
     */
    private function orderAction(): array
    {
        return [
            '@type' => 'OrderAction',
            'target' => [
                '@type' => 'EntryPoint',
                'urlTemplate' => ShopFacts::shopUrl(),
                'actionPlatform' => self::ORDER_PLATFORMS,
            ],
            'deliveryMethod' => self::PICKUP_DELIVERY,
        ];
    }
}
