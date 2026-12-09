<?php

declare(strict_types=1);

namespace App\Admin\Audit;

use App\Admin\Action\AdminAction;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\RiskLevel;
use App\Admin\Command\CommandDescriptor;
use App\Admin\Screen\ChatScreen;
use App\Admin\Screen\ScreenRoute;

final readonly class AuditSubject
{
    private const SCREEN_KEY_FORMAT = 'screen:%s';

    private function __construct(
        public AdminActionKey|ScreenRoute $target,
        public RiskLevel $risk,
        public bool $touchesPersonalData,
    ) {
    }

    public static function action(AdminAction $action): self
    {
        return new self($action->key(), $action->riskLevel(), $action->touchesPersonalData());
    }

    public static function screen(ChatScreen $screen): self
    {
        return new self($screen->route(), RiskLevel::ReadOnly, $screen->touchesPersonalData());
    }

    public static function command(CommandDescriptor $descriptor, bool $touchesPersonalData): self
    {
        $target = $descriptor->target->target();

        return new self($target, $target instanceof AdminActionKey ? RiskLevel::Low : RiskLevel::ReadOnly, $touchesPersonalData);
    }

    public function key(): string
    {
        return $this->target instanceof AdminActionKey
            ? $this->target->value
            : sprintf(self::SCREEN_KEY_FORMAT, $this->target->name);
    }
}
