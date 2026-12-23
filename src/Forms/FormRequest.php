<?php

declare(strict_types=1);

namespace App\Forms;

final readonly class FormRequest
{
    public const string ID = 'mino_form';
    public const string VALUES = 'mino_fields';
    public const string TRAP = 'mino_website';
    public const string PROOF = 'mino_proof';
    private const string JSON = 'application/json';

    /**
     * @param array<int, string> $values
     */
    private function __construct(
        public FormKind $kind,
        public array $values,
        public bool $isTrapped,
        public bool $isProven,
        public bool $wantsJson,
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
            isTrapped: self::text($_POST[self::TRAP] ?? null) !== '',
            isProven: hash_equals(self::proof($kind), self::text($_POST[self::PROOF] ?? null)),
            wantsJson: str_contains((string) ($_SERVER['HTTP_ACCEPT'] ?? ''), self::JSON),
        );
    }

    public static function proof(FormKind $kind): string
    {
        return wp_hash(self::ID . '|' . $kind->value);
    }

    private static function text(mixed $value): string
    {
        return is_string($value) ? trim(wp_unslash($value)) : '';
    }
}
