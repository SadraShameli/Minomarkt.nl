<?php

declare(strict_types=1);

namespace App\Schema;

use App\Core\Config\Section\RestaurantOptions;
use App\Helpers\OpeningHours;
use App\ServiceArea\BrandName;
use App\ThirdParty\Seo\Metadata;

final class StoreSchema extends LocalBusinessSchema
{
    private const string PRICE_RANGE = '€';

    public function __construct(
        RestaurantOptions $options,
        private readonly \WP_Post $page,
    ) {
        parent::__construct($options);
    }

    protected function node(): SchemaNode
    {
        return SchemaNode::Store;
    }

    protected function days(): array
    {
        return OpeningHours::shopDays();
    }

    protected function details(): array
    {
        return [
            'name' => BrandName::MinoMarkt->value,
            'description' => Metadata::postDescription($this->page),
            'url' => (string) get_permalink($this->page),
            'image' => $this->imageUrl((int) get_post_thumbnail_id($this->page)) ?? $this->imageUrl($this->options->photoId()),
            'priceRange' => self::PRICE_RANGE,
            'paymentAccepted' => $this->options->paymentMethods(),
            'currenciesAccepted' => get_woocommerce_currency(),
        ];
    }
}
