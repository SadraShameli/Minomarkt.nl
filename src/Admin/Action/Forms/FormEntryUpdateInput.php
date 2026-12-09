<?php

declare(strict_types=1);

namespace App\Admin\Action\Forms;

use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;
use App\ThirdParty\GravityForms\FormEntryOperation;
use App\ThirdParty\GravityForms\FormEntryWorkflow;
use App\ThirdParty\GravityForms\FormEntryWorkflowOperation;
use App\ThirdParty\GravityForms\FormSubmission;

final readonly class FormEntryUpdateInput implements AdminActionInput
{
    private const SEPARATOR = '.';

    private const VERSION_PATTERN = '/^[0-9a-f]{12}$/D';

    public function __construct(
        public int $entryId,
        public FormEntryOperation|FormEntryWorkflowOperation $operation,
        public string $version,
        public ?string $assignee = null,
    ) {
        if ($entryId <= 0 || preg_match(self::VERSION_PATTERN, $version) !== 1) {
            throw InvalidAdminActionInput::forField(AdminActionKey::FormEntryUpdate, 'entry');
        }

        if ($operation === FormEntryWorkflowOperation::Assign
            ? $assignee === null || !FormEntryWorkflow::isAssigneeKey($assignee)
            : $assignee !== null) {
            throw InvalidAdminActionInput::forField(AdminActionKey::FormEntryUpdate, 'assignee');
        }
    }

    public static function forEntry(FormSubmission $entry, FormEntryOperation|FormEntryWorkflowOperation $operation, ?string $assignee = null): self
    {
        return new self($entry->entryId, $operation, $entry->version(), $assignee);
    }

    public static function fromArgument(string $argument): self
    {
        $parts = explode(self::SEPARATOR, $argument, 4);
        if (count($parts) < 3 || !ctype_digit($parts[0])) {
            throw InvalidAdminActionInput::forField(AdminActionKey::FormEntryUpdate, 'argument');
        }

        return new self((int) $parts[0], self::operation($parts[1]), $parts[2], $parts[3] ?? null);
    }

    /**
     * @param array<string, mixed> $data
     */
    public static function fromArray(array $data): self
    {
        $entryId = $data['entryId'] ?? null;
        $operation = $data['operation'] ?? null;
        $version = $data['version'] ?? null;
        $assignee = $data['assignee'] ?? null;
        if (!is_int($entryId) || !is_string($operation) || !is_string($version) || ($assignee !== null && !is_string($assignee))) {
            throw InvalidAdminActionInput::forField(AdminActionKey::FormEntryUpdate, 'input');
        }

        return new self($entryId, self::operation($operation), $version, $assignee);
    }

    public function argument(): string
    {
        return implode(self::SEPARATOR, [$this->entryId, $this->operation->value, $this->version])
            . ($this->assignee !== null ? self::SEPARATOR . $this->assignee : '');
    }

    /**
     * @return array{entryId: int, operation: string, version: string, assignee: ?string}
     */
    public function jsonSerialize(): array
    {
        return ['entryId' => $this->entryId, 'operation' => $this->operation->value, 'version' => $this->version, 'assignee' => $this->assignee];
    }

    private static function operation(string $value): FormEntryOperation|FormEntryWorkflowOperation
    {
        return FormEntryOperation::tryFrom($value)
            ?? FormEntryWorkflowOperation::tryFrom($value)
            ?? throw InvalidAdminActionInput::forField(AdminActionKey::FormEntryUpdate, 'operation');
    }
}
