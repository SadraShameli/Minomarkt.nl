<?php

declare(strict_types=1);

namespace App\Schema;

use App\Core\Config\Section\RestaurantOptions;
use App\Helpers\OpeningHoursDay;

abstract class LocalBusinessSchema
{
    public const string ADDRESS_COUNTRY = 'NL';

    private const string ADDRESS_REGION = 'Noord-Holland';

    public function __construct(protected readonly RestaurantOptions $options)
    {
    }

    abstract protected function node(): SchemaNode;

    /**
     * @return array<string, mixed>
     */
    abstract protected function details(): array;

    /**
     * @return array<string, OpeningHoursDay>
     */
    abstract protected function days(): array;

    /**
     * @return array<string, mixed>
     */
    public function build(): array
    {
        $schema = [
            '@type' => $this->node()->type(),
            '@id' => $this->node()->id(),
            ...$this->details(),
            'telephone' => $this->options->internationalPhone(),
            'email' => $this->options->email(),
            'address' => $this->address(),
            'geo' => $this->geo(),
            'openingHoursSpecification' => $this->openingHours(),
            'amenityFeature' => $this->amenities(),
            'parentOrganization' => SchemaNode::Organization->reference(),
        ];

        return array_filter(
            $schema,
            static fn (mixed $value): bool => $value !== '' && $value !== [] && $value !== null,
        );
    }

    protected function imageUrl(int $attachmentId): ?string
    {
        $url = $attachmentId > 0 ? wp_get_attachment_image_url($attachmentId, 'full') : false;

        return is_string($url) ? $url : null;
    }

    /**
     * @return list<array<string, bool|string>>
     */
    private function amenities(): array
    {
        return [[
            '@type' => 'LocationFeatureSpecification',
            'name' => (string) __('Gratis parkeren', 'minomarkt'),
            'value' => true,
        ]];
    }

    /**
     * @return array<string, string>
     */
    private function address(): array
    {
        if (!$this->options->hasAddress()) {
            return [];
        }

        return array_filter([
            '@type' => 'PostalAddress',
            'streetAddress' => $this->options->streetAddress(),
            'postalCode' => $this->options->postcode(),
            'addressLocality' => $this->options->city(),
            'addressRegion' => self::ADDRESS_REGION,
            'addressCountry' => self::ADDRESS_COUNTRY,
        ], static fn (string $value): bool => $value !== '');
    }

    /**
     * @return array<string, float|string>
     */
    private function geo(): array
    {
        $latitude = $this->options->latitude();
        $longitude = $this->options->longitude();
        if ($latitude === null || $longitude === null) {
            return [];
        }

        return [
            '@type' => 'GeoCoordinates',
            'latitude' => $latitude,
            'longitude' => $longitude,
        ];
    }

    /**
     * @return list<array<string, string>>
     */
    private function openingHours(): array
    {
        $specs = [];
        foreach ($this->days() as $day) {
            if (!$day->isOpen()) {
                continue;
            }

            $specs[] = [
                '@type' => 'OpeningHoursSpecification',
                'dayOfWeek' => $day->day->value,
                'opens' => $day->open,
                'closes' => $day->close,
            ];
        }

        return $specs;
    }
}
