<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

final readonly class FormEntryOptions
{
    public const FIELD_NAME = 'entry_forms';

    /** @var list<int> */
    public array $formIds;

    /**
     * @param array<string, mixed> $data
     */
    public function __construct(array $data)
    {
        $values = $data[self::FIELD_NAME] ?? [];
        $ids = [];
        foreach (is_array($values) ? $values : [] as $value) {
            if ((is_int($value) || (is_string($value) && ctype_digit($value))) && (int) $value > 0) {
                $ids[] = (int) $value;
            }
        }

        $this->formIds = array_values(array_unique($ids));
    }

    public function includes(int $formId): bool
    {
        return in_array($formId, $this->formIds, true);
    }
}
