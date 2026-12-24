<?php

declare(strict_types=1);

namespace App\Forms;

final readonly class FormEntryWorkflow
{
    private const string ASSIGNEE_PATTERN = '/^[0-9a-f]{64}$/D';

    public function __construct(
        public bool $handled = false,
        public ?string $assignee = null,
        public string $revision = '',
    ) {
    }

    public static function isAssigneeKey(string $key): bool
    {
        return preg_match(self::ASSIGNEE_PATTERN, $key) === 1;
    }
}
