<?php

declare(strict_types=1);

namespace App\Admin\Action\Cache;

use App\Admin\Action\ActionArguments;
use App\Admin\Action\AdminAction;
use App\Admin\Action\AdminActionContext;
use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionResult;
use App\Admin\Action\ConfirmationScope;
use App\Admin\Action\LoggedToStaffChat;
use App\Admin\Action\RiskLevel;
use App\Admin\Actor\AdminRole;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\Icon;
use App\Cli\Cache\CacheFlusher;
use App\Cli\Cache\EdgeCacheFlusher;
use App\Cli\Cache\OriginCacheFlusher;
use App\Cli\Cache\PageCacheFlusher;

final readonly class CacheClearAction implements AdminAction, LoggedToStaffChat
{
    /** @var list<CacheFlusher> */
    private array $flushers;

    /**
     * @param list<CacheFlusher>|null $flushers
     */
    public function __construct(?array $flushers = null)
    {
        $this->flushers = $flushers ?? [new OriginCacheFlusher(), new PageCacheFlusher(), new EdgeCacheFlusher()];
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::CacheClear;
    }

    public function riskLevel(): RiskLevel
    {
        return RiskLevel::Medium;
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
        return ConfirmationScope::Actor;
    }

    public function requiresDeferredAcknowledgement(): bool
    {
        return false;
    }

    public function touchesPersonalData(): bool
    {
        return false;
    }

    /**
     * @param array<string, mixed> $data
     */
    public function decodeInput(array $data): CacheClearInput
    {
        return CacheClearInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): CacheClearInput
    {
        return new CacheClearInput();
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        return ChatSummary::of(__('Alle caches legen (theme, object cache, paginacache en CDN). De site is daarna even trager.', 'minomarkt'));
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $cleared = [];
        foreach ($this->flushers as $flusher) {
            array_push($cleared, ...$flusher->flush());
        }

        $outcome = new CacheClearOutcome($cleared);

        if ($cleared === []) {
            return AdminActionResult::ok(ChatSummary::of(Icon::Cache->label(__('Er zijn geen actieve caches gevonden die ik kan legen.', 'minomarkt'))), $outcome);
        }

        return AdminActionResult::ok(
            ChatSummary::of(Icon::Cache->label(sprintf(_n('De cache is geleegd op %d plek. De website kan daarna even trager laden.', 'De cache is geleegd op %d plekken. De website kan daarna even trager laden.', count($cleared), 'minomarkt'), count($cleared)))),
            $outcome,
        );
    }

    public function staffLogLine(AdminActionResult $result): ?ChatSummary
    {
        return $result->success ? $result->summary : null;
    }
}
