<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Screen\ChatSummary;
use App\ThirdParty\Notifications\Chat\ChatDocument;

final readonly class AdminActionResult
{
    private function __construct(
        public bool $success,
        public ChatSummary $summary,
        public AdminActionOutcome $outcome,
        public ?ChatDocument $document = null,
    ) {
    }

    public static function ok(ChatSummary $summary, AdminActionOutcome $outcome, ?ChatDocument $document = null): self
    {
        return new self(true, $summary, $outcome, $document);
    }

    public static function failed(ChatSummary $summary, AdminActionOutcome $outcome): self
    {
        return new self(false, $summary, $outcome);
    }
}
