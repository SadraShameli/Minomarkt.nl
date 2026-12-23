<?php

declare(strict_types=1);

namespace App\Pages;

use App\ThirdParty\GravityForms\FormDateFormat;

final readonly class CateringStartField
{
    /**
     * @param list<string> $choices
     */
    private function __construct(
        public string $target,
        public string $label,
        public CateringStartType $type,
        public string $minimum,
        public string $placeholder,
        public ?FormDateFormat $dateFormat,
        public array $choices,
    ) {
    }

    public static function of(int $formId, \GF_Field $field): ?self
    {
        $type = CateringStartType::tryFrom((string) $field->type);
        if ($type === null) {
            return null;
        }

        $dateFormat = $type === CateringStartType::Date ? FormDateFormat::tryFrom((string) $field->dateFormat) ?? FormDateFormat::MonthDaySlash : null;

        return new self(
            sprintf('input_%d_%d', $formId, $field->id),
            (string) $field->label,
            $type,
            (string) $field->rangeMin,
            (string) $field->placeholder ?: $dateFormat?->placeholder() ?? '',
            $dateFormat,
            self::choices($field),
        );
    }

    /**
     * @return list<string>
     */
    private static function choices(\GF_Field $field): array
    {
        $choices = is_array($field->choices) ? array_column($field->choices, 'value') : [];

        return array_values(array_filter($choices, is_string(...)));
    }
}
