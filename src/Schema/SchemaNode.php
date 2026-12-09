<?php

declare(strict_types=1);

namespace App\Schema;

enum SchemaNode: string
{
    case Organization = 'schema-publishing-organization';
    case Restaurant = 'restaurant';
    case Store = 'store';
    case Catering = 'catering';

    public function type(): string
    {
        return match ($this) {
            self::Organization => 'Organization',
            self::Restaurant => 'Restaurant',
            self::Store => 'GroceryStore',
            self::Catering => 'Service',
        };
    }

    public function id(): string
    {
        return trailingslashit((string) home_url('/')) . '#' . $this->value;
    }

    /**
     * @return array{'@id': string}
     */
    public function reference(): array
    {
        return ['@id' => $this->id()];
    }

    /**
     * @return array{'@type': string, '@id': string, name: string, url: string}
     */
    public function summary(string $name, string $url): array
    {
        return ['@type' => $this->type(), '@id' => $this->id(), 'name' => $name, 'url' => $url];
    }
}
