<?php

declare(strict_types=1);

namespace App\Admin\Action\Forms;

use App\Admin\Action\AdminActionOutcome;
use App\ThirdParty\GravityForms\FormEntryOperation;
use App\ThirdParty\GravityForms\FormEntryWorkflowOperation;

final readonly class FormEntryUpdateOutcome implements AdminActionOutcome
{
    public function __construct(public int $entryId, public FormEntryOperation|FormEntryWorkflowOperation $operation, public bool $changed, public ?string $assignee = null)
    {
    }

    /**
     * @return array<string, string>
     */
    public function auditFields(): array
    {
        $fields = ['entry_id' => (string) $this->entryId, 'operation' => $this->operation->value, 'changed' => $this->changed ? '1' : '0'];
        if ($this->assignee !== null) {
            $fields['assignee'] = $this->assignee;
        }

        return $fields;
    }
}
