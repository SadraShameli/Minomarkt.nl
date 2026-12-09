<?php

declare(strict_types=1);

namespace App\Admin\Action\Forms;

use App\Admin\Action\ActionArguments;
use App\Admin\Action\AdminAction;
use App\Admin\Action\AdminActionContext;
use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionResult;
use App\Admin\Action\ConfirmationScope;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Action\RefreshesSourceScreen;
use App\Admin\Action\RiskLevel;
use App\Admin\Actor\AdminRole;
use App\Admin\Screen\ButtonTarget;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\FormsScreen;
use App\Admin\Screen\ScreenRoute;
use App\Helpers\DatabaseLockLease;
use App\ThirdParty\GravityForms\FormEntryOperation;
use App\ThirdParty\GravityForms\FormEntryQuery;
use App\ThirdParty\GravityForms\FormEntryWorkflowOperation;
use App\ThirdParty\GravityForms\FormSubmission;

final readonly class FormEntryUpdateAction implements AdminAction, RefreshesSourceScreen
{
    private const NOT_FOUND = 'not_found';

    private const int LOCK_WAIT_SECONDS = 3;

    public function __construct(private FormEntryQuery $entries, private FormAssignees $assignees = new FormAssignees())
    {
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::FormEntryUpdate;
    }

    public function riskLevel(): RiskLevel
    {
        return RiskLevel::High;
    }

    public function requiredRole(): AdminRole
    {
        return AdminRole::Owner;
    }

    public function requiresConfirmation(): bool
    {
        return true;
    }

    public function confirmationScope(): ConfirmationScope
    {
        return ConfirmationScope::Subject;
    }

    public function requiresDeferredAcknowledgement(): bool
    {
        return false;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    /**
     * @param array<string, mixed> $data
     */
    public function decodeInput(array $data): FormEntryUpdateInput
    {
        return FormEntryUpdateInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): FormEntryUpdateInput
    {
        return FormEntryUpdateInput::fromArgument($arguments->argument);
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        $input = $this->expect($input);

        $assignee = $input->assignee !== null ? $this->assignees->find($input->assignee) : null;
        $description = match (true) {
            $input->operation === FormEntryOperation::Delete => sprintf(__('Inzending #%d wordt definitief verwijderd. Je kunt die daarna niet meer herstellen.', 'minomarkt'), $input->entryId),
            $assignee !== null => sprintf(__('Inzending #%1$d toewijzen aan %2$s?', 'minomarkt'), $input->entryId, FormAssignees::label($assignee)),
            default => sprintf(__('Inzending #%1$d: %2$s', 'minomarkt'), $input->entryId, $input->operation->label()),
        };

        return ChatSummary::of($description);
    }

    public function sourceScreen(AdminActionInput $input): ButtonTarget
    {
        return ButtonTarget::navigate(ScreenRoute::Forms, FormsScreen::entryArgument($this->expect($input)->entryId));
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $this->expect($context->input);
        $failed = new FormEntryUpdateOutcome($input->entryId, $input->operation, false, $input->assignee);
        if ($context->actor->role?->atLeast($this->requiredRole()) !== true) {
            return AdminActionResult::failed(ChatSummary::of(__('Alleen eigenaren kunnen inzendingen wijzigen.', 'minomarkt')), $failed);
        }

        $lease = self::lease($input->entryId);
        if ($lease === null) {
            return AdminActionResult::failed(ChatSummary::of(__('Deze inzending wordt al gewijzigd. Open de inzending opnieuw.', 'minomarkt')), $failed);
        }

        try {
            $entry = $this->entries->find($input->entryId);
            if ($entry === null || !hash_equals($entry->version(), $input->version)) {
                return self::stale($failed);
            }

            return $input->operation instanceof FormEntryWorkflowOperation
                ? $this->updateWorkflow($entry, $input->operation, $input->assignee, $failed)
                : $this->updateEntry($entry, $input->operation, $failed);
        } finally {
            $lease->release();
        }
    }

    private function updateEntry(FormSubmission $entry, FormEntryOperation $operation, FormEntryUpdateOutcome $failed): AdminActionResult
    {
        if (!$operation->isAllowed($entry)) {
            return self::stale($failed);
        }

        $result = $operation === FormEntryOperation::Delete
            ? \GFAPI::delete_entry($entry->entryId)
            : \GFAPI::update_entry_property($entry->entryId, $operation->property(), $operation->value());

        if (is_wp_error($result) || $result === false) {
            return AdminActionResult::failed(ChatSummary::of(__('De wijziging is mislukt. Open de inzending opnieuw om de huidige status te controleren.', 'minomarkt')), $failed);
        }

        if ($operation === FormEntryOperation::Delete) {
            $remaining = \GFAPI::get_entry($entry->entryId);
            $verified = is_wp_error($remaining) && $remaining->get_error_code() === self::NOT_FOUND;
        } else {
            $updated = $this->entries->find($entry->entryId);
            $verified = $updated !== null && $operation->matches($updated);
        }

        if (!$verified) {
            return AdminActionResult::failed(ChatSummary::of(__('Ik kon de wijziging niet controleren. Open Formulieren opnieuw en controleer de status voordat je het nog eens probeert.', 'minomarkt')), $failed);
        }

        $message = match ($operation) {
            FormEntryOperation::Read => __('Inzending #%d staat nu op gelezen.', 'minomarkt'),
            FormEntryOperation::Unread => __('Inzending #%d staat nu op ongelezen.', 'minomarkt'),
            FormEntryOperation::Spam => __('Inzending #%d staat nu in Spam.', 'minomarkt'),
            FormEntryOperation::Trash => __('Inzending #%d staat nu in de prullenbak.', 'minomarkt'),
            FormEntryOperation::Restore => __('Inzending #%d staat weer in de inbox.', 'minomarkt'),
            FormEntryOperation::Delete => __('Inzending #%d is definitief verwijderd.', 'minomarkt'),
        };

        return AdminActionResult::ok(ChatSummary::of(sprintf($message, $entry->entryId)), new FormEntryUpdateOutcome($entry->entryId, $operation, true));
    }

    private function updateWorkflow(FormSubmission $entry, FormEntryWorkflowOperation $operation, ?string $assignee, FormEntryUpdateOutcome $failed): AdminActionResult
    {
        $target = $assignee !== null ? $this->assignees->revalidate($assignee) : null;
        if ($assignee !== null && $target === null) {
            return AdminActionResult::failed(ChatSummary::of(__('Deze medewerker heeft geen toegang meer tot de bot. Kies opnieuw iemand uit de lijst.', 'minomarkt')), $failed);
        }

        if (!$operation->isAllowed($entry, $assignee)) {
            return self::stale($failed);
        }

        $updated = $operation->updated($entry->workflow, $assignee);
        if (!$updated->save($entry->entryId, $entry->formId) || $this->entries->find($entry->entryId)?->workflow != $updated) {
            return AdminActionResult::failed(ChatSummary::of(__('Ik kon de wijziging niet opslaan of controleren. Open de inzending opnieuw.', 'minomarkt')), $failed);
        }

        $message = match ($operation) {
            FormEntryWorkflowOperation::Assign => $target !== null
                ? sprintf(__('Inzending #%1$d is toegewezen aan %2$s.', 'minomarkt'), $entry->entryId, FormAssignees::label($target))
                : throw new \LogicException('Assigning a form entry requires a configured administrator.'),
            FormEntryWorkflowOperation::Unassign => sprintf(__('De toewijzing van inzending #%d is gewist.', 'minomarkt'), $entry->entryId),
            FormEntryWorkflowOperation::Handle => sprintf(__('Inzending #%d is afgehandeld.', 'minomarkt'), $entry->entryId),
            FormEntryWorkflowOperation::Reopen => sprintf(__('Inzending #%d is heropend.', 'minomarkt'), $entry->entryId),
        };

        return AdminActionResult::ok(ChatSummary::of($message), new FormEntryUpdateOutcome($entry->entryId, $operation, true, $assignee));
    }

    private static function stale(FormEntryUpdateOutcome $failed): AdminActionResult
    {
        return AdminActionResult::failed(ChatSummary::of(__('Deze inzending is gewijzigd, verwijderd of niet meer geselecteerd. Open de formulieren opnieuw.', 'minomarkt')), $failed);
    }

    private static function lease(int $entryId): ?DatabaseLockLease
    {
        global $wpdb;

        $name = sprintf('mino_form_entry_%d_%d', get_current_blog_id(), $entryId);
        if ((string) $wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s, %d)', $name, self::LOCK_WAIT_SECONDS)) !== '1') {
            return null;
        }

        return new DatabaseLockLease(static function () use ($wpdb, $name): void {
            $wpdb->query($wpdb->prepare('SELECT RELEASE_LOCK(%s)', $name));
        });
    }

    private function expect(AdminActionInput $input): FormEntryUpdateInput
    {
        return $input instanceof FormEntryUpdateInput
            ? $input
            : throw InvalidAdminActionInput::forField($this->key(), 'input');
    }
}
