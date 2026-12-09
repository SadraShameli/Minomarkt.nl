<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Actor\ActorIdentity;
use App\Admin\Audit\AuditLogEntry;
use App\Admin\Audit\AuditLogWriter;
use App\Admin\Audit\AuditOutcome;
use App\Admin\Audit\AuditPolicy;
use App\Admin\Audit\AuditSubject;
use App\Admin\Interaction\SystemScreens;
use App\Helpers\DeferredSideEffects;
use App\ThirdParty\Notifications\Chat\ChatNotificationPayload;
use App\ThirdParty\Notifications\Chat\ChatNotificationRegistry;
use App\ThirdParty\Notifications\Chat\ChatTopic;

final readonly class AdminActionExecutor
{
    public function __construct(
        private AuditLogWriter $audit,
        private ChatNotificationRegistry $notifications,
    ) {
    }

    public function run(AdminAction $action, ActorIdentity $actor, AdminActionInput $input): AdminActionResult
    {
        try {
            $result = $action->execute(new AdminActionContext($actor, $input));
        } catch (\Throwable $e) {
            $this->record(AuditLogEntry::forOutcome(AuditSubject::action($action), $actor, AuditOutcome::Failure, $e::class));

            throw $e;
        }

        $this->record(AuditLogEntry::forResult($action, $actor, $result));
        $this->announce($action, $actor, $result);

        return $result;
    }

    public function record(AuditLogEntry $entry): void
    {
        if (AuditPolicy::shouldLog($entry->subject, $entry->outcome)) {
            $this->audit->record($entry);
        }
    }

    private function announce(AdminAction $action, ActorIdentity $actor, AdminActionResult $result): void
    {
        $line = $action instanceof LoggedToStaffChat ? $action->staffLogLine($result) : null;
        if ($line === null) {
            return;
        }

        $screen = SystemScreens::staffLog($line, $actor, new \DateTimeImmutable('now', wp_timezone()));
        DeferredSideEffects::run(function () use ($screen): void {
            $this->notifications->dispatch(ChatNotificationPayload::staffBroadcast($screen, ChatTopic::Log));
        });
    }
}
