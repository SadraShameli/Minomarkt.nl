<?php

declare(strict_types=1);

namespace App\ThirdParty\GravityForms;

enum FormEntryWorkflowOperation: string
{
    case Assign = 'assign';
    case Unassign = 'unassign';
    case Handle = 'handle';
    case Reopen = 'reopen';

    public function label(): string
    {
        return match ($this) {
            self::Assign => __('Toewijzen', 'minomarkt'),
            self::Unassign => __('Toewijzing wissen', 'minomarkt'),
            self::Handle => __('Markeer als afgehandeld', 'minomarkt'),
            self::Reopen => __('Heropenen', 'minomarkt'),
        };
    }

    public function isAllowed(FormSubmission $entry, ?string $assignee): bool
    {
        return $entry->status === FormEntryStatus::Active && match ($this) {
            self::Assign => $assignee !== null && $entry->workflow->assignee !== $assignee,
            self::Unassign => $entry->workflow->assignee !== null,
            self::Handle => !$entry->workflow->handled,
            self::Reopen => $entry->workflow->handled,
        };
    }

    public function updated(FormEntryWorkflow $previous, ?string $assignee): FormEntryWorkflow
    {
        $revision = wp_generate_uuid4();

        return match ($this) {
            self::Assign => new FormEntryWorkflow($previous->handled, $assignee, $revision),
            self::Unassign => new FormEntryWorkflow($previous->handled, null, $revision),
            self::Handle => new FormEntryWorkflow(true, $previous->assignee, $revision),
            self::Reopen => new FormEntryWorkflow(false, $previous->assignee, $revision),
        };
    }
}
