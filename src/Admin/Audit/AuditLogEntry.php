<?php

declare(strict_types=1);

namespace App\Admin\Audit;

use App\Admin\Action\AdminAction;
use App\Admin\Action\AdminActionResult;
use App\Admin\Actor\ActorIdentity;

final readonly class AuditLogEntry
{
    /**
     * @param array<string, string> $payload
     */
    public function __construct(
        public AuditSubject $subject,
        public ActorIdentity $actor,
        public AuditOutcome $outcome,
        public string $summary,
        public array $payload,
        public \DateTimeImmutable $occurredAt,
    ) {
    }

    public static function forResult(AdminAction $action, ActorIdentity $actor, AdminActionResult $result): self
    {
        return new self(
            subject: AuditSubject::action($action),
            actor: $actor,
            outcome: $result->success ? AuditOutcome::Success : AuditOutcome::Failure,
            summary: $result->summary->plainText(),
            payload: $result->outcome->auditFields(),
            occurredAt: new \DateTimeImmutable(),
        );
    }

    /**
     * @param array<string, string> $payload
     */
    public static function forOutcome(AuditSubject $subject, ActorIdentity $actor, AuditOutcome $outcome, string $summary, array $payload = []): self
    {
        return new self(
            subject: $subject,
            actor: $actor,
            outcome: $outcome,
            summary: $summary,
            payload: $payload,
            occurredAt: new \DateTimeImmutable(),
        );
    }
}
