<?php

declare(strict_types=1);

namespace App\Forms;

final readonly class FormRequest
{
    public const string ID = 'mino_form';
    public const string VALUES = 'mino_fields';
    public const string TRAP = 'mino_website';
    private const string LINK = '#https?://|www\.|\[url|<a\s#i';

    /**
     * @param array<int, string> $values
     */
    private function __construct(
        public FormKind $kind,
        public array $values,
        public FormEntryStatus $status,
    ) {
    }

    public static function current(): ?self
    {
        $kind = FormKind::fromField(self::text($_POST[self::ID] ?? null));
        if ($kind === null) {
            return null;
        }

        $values = [];
        foreach ((array) ($_POST[self::VALUES] ?? []) as $id => $value) {
            $values[(int) $id] = self::text($value);
        }

        return new self(
            kind: $kind,
            values: $values,
            status: self::judge($values),
        );
    }

    /**
     * @param array<int, string> $values
     */
    private static function judge(array $values): FormEntryStatus
    {
        return match (true) {
            self::text($_POST[self::TRAP] ?? null) !== '' => FormEntryStatus::Spam,
            FormMoment::isPlausible(self::text($_POST[FormMoment::FIELD] ?? null)) => FormEntryStatus::Active,
            FormStart::isPlausible() && !array_any($values, static fn (string $value): bool => preg_match(self::LINK, $value) === 1) => FormEntryStatus::Active,
            default => FormEntryStatus::Doubtful,
        };
    }

    private static function text(mixed $value): string
    {
        return is_string($value) ? trim(wp_unslash($value)) : '';
    }
}
