<?php

declare(strict_types=1);

namespace App\Schema;

use App\Core\Config\OptionsRepository;
use App\ThirdParty\Seo\Metadata;

final readonly class CateringSchema
{
    private const string SERVICE_TYPE = 'Catering';

    public function __construct(private \WP_Post $page)
    {
    }

    /**
     * @return array<string, mixed>
     */
    public function build(): array
    {
        return array_filter([
            '@type' => SchemaNode::Catering->type(),
            '@id' => SchemaNode::Catering->id(),
            'name' => html_entity_decode(get_the_title($this->page), ENT_QUOTES | ENT_HTML5),
            'serviceType' => self::SERVICE_TYPE,
            'description' => Metadata::postDescription($this->page),
            'url' => (string) get_permalink($this->page),
            'provider' => SchemaNode::Restaurant->reference(),
            'areaServed' => OptionsRepository::instance()->restaurant()->areaServed(),
        ], static fn (mixed $value): bool => $value !== '');
    }
}
