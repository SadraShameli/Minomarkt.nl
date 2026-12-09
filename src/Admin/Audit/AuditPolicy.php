<?php

declare(strict_types=1);

namespace App\Admin\Audit;

use App\Admin\Action\RiskLevel;

final class AuditPolicy
{
    public static function shouldLog(AuditSubject $subject, AuditOutcome $outcome): bool
    {
        if ($subject->touchesPersonalData) {
            return true;
        }

        return match ($outcome) {
            AuditOutcome::Success, AuditOutcome::Failure => $subject->risk !== RiskLevel::ReadOnly,
            AuditOutcome::Denied, AuditOutcome::Cancelled, AuditOutcome::Expired => true,
        };
    }
}
