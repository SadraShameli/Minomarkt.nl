<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

use App\Forms\FormKind;

final readonly class FormEntryOptions
{
    public const FIELD_NAME = 'entry_forms';

    /** @var list<FormKind> */
    public array $kinds;

    /**
     * @param array<string, mixed> $data
     */
    public function __construct(array $data)
    {
        $values = $data[self::FIELD_NAME] ?? [];
        $kinds = [];
        foreach (is_array($values) ? $values : [] as $value) {
            $kind = FormKind::fromField($value);
            if ($kind !== null) {
                $kinds[$kind->value] = $kind;
            }
        }

        $this->kinds = array_values($kinds);
    }

    public function includes(FormKind $kind): bool
    {
        return in_array($kind, $this->kinds, true);
    }
}
