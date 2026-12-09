<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

final readonly class FormEntryWorkflow
{
    private const string META_KEY = '_mino_form_entry_workflow';

    private const string SEPARATOR = '|';

    private const string OPEN = 'open';

    private const string HANDLED = 'handled';

    private const string ASSIGNEE_PATTERN = '/^[0-9a-f]{64}$/D';

    public function __construct(
        public bool $handled = false,
        public ?string $assignee = null,
        public string $revision = '',
    ) {
    }

    public static function forEntry(int $entryId): self
    {
        $raw = gform_get_meta($entryId, self::META_KEY);
        if (!is_string($raw)) {
            return new self();
        }

        $parts = explode(self::SEPARATOR, $raw);
        if (count($parts) !== 3 || !in_array($parts[0], [self::OPEN, self::HANDLED], true)) {
            return new self();
        }

        return new self($parts[0] === self::HANDLED, $parts[2] !== '' ? $parts[2] : null, $parts[1]);
    }

    /** @return array{key: string, value: string, operator: string} */
    public static function handledFilter(): array
    {
        return ['key' => self::META_KEY, 'value' => self::HANDLED . self::SEPARATOR . '%', 'operator' => 'LIKE'];
    }

    public static function isAssigneeKey(string $key): bool
    {
        return preg_match(self::ASSIGNEE_PATTERN, $key) === 1;
    }

    public function save(int $entryId, int $formId): bool
    {
        $value = implode(self::SEPARATOR, [$this->handled ? self::HANDLED : self::OPEN, $this->revision, $this->assignee ?? '']);
        $changed = gform_update_meta($entryId, self::META_KEY, $value, $formId);

        return is_int($changed) && $changed > 0;
    }
}
