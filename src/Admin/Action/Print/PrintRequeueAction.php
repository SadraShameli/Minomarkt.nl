<?php

declare(strict_types=1);

namespace App\Admin\Action\Print;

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
use App\Admin\Screen\Icon;
use App\Admin\Screen\ScreenRoute;
use App\Order\Order;
use App\ThirdParty\Printing\PrintQueue;
use App\ThirdParty\Printing\Jobs\PrintJob;
use App\ThirdParty\Printing\Jobs\PrintJobConflict;
use App\ThirdParty\Printing\Jobs\PrintJobStatus;
use App\ThirdParty\Printing\Jobs\PrintJobStore;
use App\ThirdParty\Printing\Jobs\PrintStorageUnavailable;

final readonly class PrintRequeueAction implements AdminAction, RefreshesSourceScreen
{
    public const ORDER_PARAMETER = 'nummer';

    public function __construct(private PrintJobStore $jobs = new PrintJobStore())
    {
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::PrintRequeue;
    }

    public function riskLevel(): RiskLevel
    {
        return RiskLevel::Low;
    }

    public function requiredRole(): AdminRole
    {
        return AdminRole::Staff;
    }

    public function requiresConfirmation(): bool
    {
        return false;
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
        return false;
    }

    /**
     * @param array<string, mixed> $data
     */
    public function decodeInput(array $data): PrintRequeueInput
    {
        return PrintRequeueInput::fromArray($data);
    }

    public function inputFrom(ActionArguments $arguments): PrintRequeueInput
    {
        $number = $arguments->parameter(self::ORDER_PARAMETER);

        return PrintRequeueInput::fromArgument($number !== '' ? $number : $arguments->argument);
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        return ChatSummary::of(sprintf(__('Bon #%d opnieuw afdrukken', 'minomarkt'), $this->expect($input)->orderId));
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $this->expect($context->input);
        $order = Order::find($input->orderId);

        if ($order === null) {
            return AdminActionResult::failed(
                ChatSummary::of(Icon::Warning->label(sprintf(__('Bestelling #%d niet gevonden', 'minomarkt'), $input->orderId))),
                new PrintRequeueOutcome($input->orderId, false, false),
            );
        }

        $wasPending = PrintQueue::isPending($order->wc());
        try {
            PrintQueue::requeue($order->wc());
            $jobs = $this->jobs->forOrder($order->id());
        } catch (PrintJobConflict $error) {
            return AdminActionResult::failed(ChatSummary::of($error->getMessage()), new PrintRequeueOutcome($order->id(), false, $wasPending));
        } catch (PrintStorageUnavailable) {
            return AdminActionResult::failed(ChatSummary::of(__('Printstatus kan niet worden gecontroleerd. Bekijk de bon voordat je opnieuw afdrukt.', 'minomarkt')), new PrintRequeueOutcome($order->id(), false, $wasPending));
        }
        $active = array_values(array_filter($jobs, static fn (PrintJob $job): bool => $job->status->active()));
        $job = $active[0] ?? $jobs[0] ?? null;
        if ($job === null) {
            return AdminActionResult::failed(ChatSummary::of(__('De printtaak kon niet worden bevestigd.', 'minomarkt')), new PrintRequeueOutcome($order->id(), false, $wasPending));
        }
        $order->wc()->add_order_note(sprintf(
            __('Herdruk aangevraagd via %1$s door %2$s', 'minomarkt'),
            $context->actor->via(),
            $context->actor->displayName,
        ));

        $summary = ChatSummary::of(Icon::Printer->label(sprintf(__('Bon #%1$s · %2$s', 'minomarkt'), $order->number(), $job->status->label())));
        $accepted = !in_array($job->status, [PrintJobStatus::Failed, PrintJobStatus::Uncertain, PrintJobStatus::Cancelled], true);
        $outcome = new PrintRequeueOutcome($order->id(), $accepted, $wasPending);

        return $accepted ? AdminActionResult::ok($summary, $outcome) : AdminActionResult::failed($summary, $outcome);
    }

    public function sourceScreen(AdminActionInput $input): ButtonTarget
    {
        return ButtonTarget::navigate(ScreenRoute::Print, (string) $this->expect($input)->orderId);
    }

    private function expect(AdminActionInput $input): PrintRequeueInput
    {
        return $input instanceof PrintRequeueInput
            ? $input
            : throw InvalidAdminActionInput::forField($this->key(), 'input');
    }
}
