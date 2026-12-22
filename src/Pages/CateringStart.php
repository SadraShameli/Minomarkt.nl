<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class CateringStart
{
    /**
     * @param list<CateringStartField> $fields
     */
    private function __construct(
        public string $title,
        public string $anchor,
        public array $fields,
    ) {
    }

    public static function of(PageOpening $opening, ?PageForm $form): ?self
    {
        if ($form === null || $form->anchor === '') {
            return null;
        }

        $action = array_find($opening->actions, static fn (PageAction $action): bool => $action->link->url === '#' . $form->anchor);

        return new self($action->link->title ?? $form->title, $form->anchor, self::fields($form->id));
    }

    /**
     * @return list<CateringStartField>
     */
    private static function fields(int $formId): array
    {
        $form = \GFAPI::get_form($formId);
        $fields = [];
        foreach (is_array($form) && is_array($form['fields'] ?? null) ? $form['fields'] : [] as $source) {
            $field = $source instanceof \GF_Field ? CateringStartField::of($formId, $source) : null;
            if ($field !== null) {
                $fields[$field->type->value] ??= $field;
            }
        }

        return array_values($fields);
    }
}
