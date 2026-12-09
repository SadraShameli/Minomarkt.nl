<?php

declare(strict_types=1);

namespace App\Schema;

use App\ThirdParty\Bundle\Bundle;
use App\ThirdParty\Woo\ProductOptions\OptionGroupRegistry;

final readonly class BundleSchema
{
    public function __construct(
        private Bundle $bundle,
        private OptionGroupRegistry $registry,
    ) {
    }

    /**
     * @return array<string, mixed>|null
     */
    public function build(): ?array
    {
        $offer = BundleOffer::fromBundle($this->bundle, $this->registry);
        $url = get_permalink($this->bundle->id);
        if ($offer === null || !is_string($url)) {
            return null;
        }

        $schema = [
            '@type' => 'Product',
            '@id' => $url . '#product',
            'name' => html_entity_decode($this->bundle->title, ENT_QUOTES | ENT_HTML5),
            'url' => $url,
            'sku' => (string) $this->bundle->id,
            'brand' => BrandSchema::site(),
            'offers' => $offer->toArray($url),
        ];

        $description = trim(wp_strip_all_tags($this->bundle->description !== '' ? $this->bundle->description : $this->bundle->subtitle));
        if ($description !== '') {
            $schema['description'] = html_entity_decode($description, ENT_QUOTES | ENT_HTML5);
        }

        if ($this->bundle->imageId !== null) {
            $image = wp_get_attachment_image_url($this->bundle->imageId, 'full');
            if (is_string($image)) {
                $schema['image'] = $image;
            }
        }

        return $schema;
    }
}
