<?php

declare(strict_types=1);

namespace App\Forms;

final readonly class FormRequest
{
    public const string ID = 'mino_form';
    public const string VALUES = 'mino_fields';
    public const string TRAP = 'mino_website';
    public const string PROOF = 'mino_proof';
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
            status: self::judge($kind, $values),
        );
    }

    public static function proof(FormKind $kind): string
    {
        return wp_hash(self::ID . '|' . $kind->value);
    }

    /**
     * @param array<int, string> $values
     */
    private static function judge(FormKind $kind, array $values): FormEntryStatus
    {
        return match (true) {
            self::text($_POST[self::TRAP] ?? null) !== '' => FormEntryStatus::Spam,
            hash_equals(self::proof($kind), self::text($_POST[self::PROOF] ?? null)) => FormEntryStatus::Active,
            FormMoment::isPlausible($kind, self::text($_POST[FormMoment::FIELD] ?? null)) && !array_any($values, static fn (string $value): bool => preg_match(self::LINK, $value) === 1) => FormEntryStatus::Active,
            default => FormEntryStatus::Doubtful,
        };
    }

    private static function text(mixed $value): string
    {
        return is_string($value) ? trim(wp_unslash($value)) : '';
    }
}
