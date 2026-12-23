<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

use App\Core\Content\PostType;
use StoutLogic\AcfBuilder\FieldsBuilder;

final class LayoutFields
{
    /**
     * @param list<LayoutField> $fields
     */
    public static function builder(string $name, array $fields): FieldsBuilder
    {
        $builder = new FieldsBuilder($name);
        foreach ($fields as $field) {
            $key = (string) $field->value;
            match ($field->kind()) {
                LayoutFieldKind::Categories => $builder->addTaxonomy($key, [
                    'label' => $field->label(),
                    'taxonomy' => 'product_cat',
                    'field_type' => 'multi_select',
                    'return_format' => 'id',
                    'add_term' => 0,
                    'save_terms' => 0,
                    'load_terms' => 0,
                    'allow_null' => 1,
                ]),
                LayoutFieldKind::Products => $builder->addRelationship($key, [
                    'label' => $field->label(),
                    'post_type' => [PostType::Product->value],
                    'filters' => ['search', 'taxonomy'],
                    'return_format' => 'id',
                    'min' => 0,
                ]),
                LayoutFieldKind::Text => $builder->addText($key, [
                    'label' => $field->label(),
                    'default_value' => $field->defaultValue(),
                ]),
                LayoutFieldKind::Toggle => $builder->addTrueFalse($key, [
                    'label' => $field->label(),
                    'ui' => 1,
                    'default_value' => $field->defaultValue(),
                ]),
                LayoutFieldKind::Image => $builder->addImage($key, [
                    'label' => $field->label(),
                    'preview_size' => 'medium',
                    'return_format' => 'id',
                ]),
            };
        }

        return $builder;
    }

    /**
     * @param list<LayoutField> $fields
     * @param array<string, mixed> $values
     * @return array<string, list<int>|string|bool|array{url: string, width: int, height: int}|null>
     */
    public static function payload(array $fields, array $values): array
    {
        $payload = [];
        foreach ($fields as $field) {
            $name = (string) $field->value;
            $payload[$name] = self::resolve($field, $values[$name] ?? null);
        }

        return $payload;
    }

    /**
     * @return list<int>|string|bool|array{url: string, width: int, height: int}|null
     */
    private static function resolve(LayoutField $field, mixed $value): array|string|bool|null
    {
        return match ($field->kind()) {
            LayoutFieldKind::Text => is_string($value) && trim($value) !== '' ? trim($value) : $field->defaultValue(),
            LayoutFieldKind::Toggle => $value === null || $value === '' ? $field->defaultValue() : (bool) $value,
            LayoutFieldKind::Image => MenuImage::fromField($value),
            LayoutFieldKind::Categories, LayoutFieldKind::Products => self::ids($value),
        };
    }

    /**
     * @return list<int>
     */
    private static function ids(mixed $value): array
    {
        if (!is_array($value)) {
            return [];
        }

        $ids = [];
        foreach ($value as $entry) {
            $id = match (true) {
                $entry instanceof \WP_Term => $entry->term_id,
                $entry instanceof \WP_Post => $entry->ID,
                is_numeric($entry) => (int) $entry,
                default => 0,
            };
            if ($id > 0) {
                $ids[] = $id;
            }
        }

        return $ids;
    }
}
