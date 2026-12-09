<?php

declare(strict_types=1);

namespace App\Schema;

use App\ServiceArea\AreaNarrative;
use App\ServiceArea\ServiceArea;

final readonly class ServiceAreaSchema
{
    public function __construct(
        private ServiceArea $area,
        private string $restaurantId,
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function build(): array
    {
        $narrative = new AreaNarrative($this->area);
        $page = [
            '@type' => 'WebPage',
            '@id' => $this->area->url . '#webpage',
            'url' => $this->area->url,
            'name' => $narrative->documentTitle(),
            'description' => $narrative->metaDescription(),
            'inLanguage' => get_bloginfo('language'),
            'spatialCoverage' => [
                '@type' => 'Place',
                'name' => $this->area->name,
                'address' => [
                    '@type' => 'PostalAddress',
                    'addressLocality' => $this->area->locality(),
                    'addressCountry' => RestaurantSchema::ADDRESS_COUNTRY,
                ],
                'containedInPlace' => [
                    '@type' => 'AdministrativeArea',
                    'name' => $this->area->municipality,
                ],
                'geo' => [
                    '@type' => 'GeoCoordinates',
                    'latitude' => $this->area->coordinates->latitude,
                    'longitude' => $this->area->coordinates->longitude,
                ],
            ],
        ];

        if ($this->restaurantId !== '') {
            $page['about'] = ['@id' => $this->restaurantId];
        }

        return $page;
    }
}
