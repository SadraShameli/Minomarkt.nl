<?php

declare(strict_types=1);

namespace App\Pages;

use App\Forms\FormControl;
use App\Forms\FormField;
use App\ThirdParty\GravityForms\SiteFormReader;

final readonly class CateringStart
{
    /** @var list<FormControl> */
    private const array CONTROLS = [FormControl::Date, FormControl::Number, FormControl::Select];

    /**
     * @param list<FormField> $fields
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
     * @return list<FormField>
     */
    private static function fields(int $formId): array
    {
        $form = SiteFormReader::find($formId);

        return array_values(array_filter(array_map(
            static fn (FormControl $control): ?FormField => $form?->field($control),
            self::CONTROLS,
        )));
    }
}
