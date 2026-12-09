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
use App\Admin\Action\RiskLevel;
use App\Admin\Actor\AdminRole;
use App\Admin\Report\DocumentRenderer;
use App\Admin\Report\DocumentRenderFailed;
use App\Admin\Report\ReceiptDocument;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\OrderLines;
use App\Order\Order;
use App\ThirdParty\Printing\ReceiptRenderer;

final readonly class ReceiptExportAction implements AdminAction
{
    public function __construct(private ReceiptRenderer $receipts, private DocumentRenderer $documents)
    {
    }

    public function key(): AdminActionKey
    {
        return AdminActionKey::ReceiptExport;
    }

    public function riskLevel(): RiskLevel
    {
        return RiskLevel::ReadOnly;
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
        return ConfirmationScope::Actor;
    }

    public function requiresDeferredAcknowledgement(): bool
    {
        return false;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    /** @param array<string, mixed> $data */
    public function decodeInput(array $data): ReceiptExportInput
    {
        return ReceiptExportInput::parse(
            is_string($data['format'] ?? null) ? $data['format'] : '',
            is_int($data['orderId'] ?? null) ? (string) $data['orderId'] : '',
            is_string($data['recipient'] ?? null) ? $data['recipient'] : '',
        );
    }

    public function inputFrom(ActionArguments $arguments): ReceiptExportInput
    {
        [$format, $orderId, $recipient] = array_pad(explode('.', $arguments->argument, 3), 3, '');

        return ReceiptExportInput::parse($format, $orderId, $recipient);
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        return ChatSummary::of(__('Bestelbon downloaden', 'minomarkt'));
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $context->input;
        if (!$input instanceof ReceiptExportInput) {
            throw InvalidAdminActionInput::forField($this->key(), 'input');
        }
        if ($context->actor->platform === null || $context->actor->externalId !== $input->recipient || $context->actor->role?->atLeast($this->requiredRole()) !== true) {
            return AdminActionResult::failed(ChatSummary::of(__('Open de bon opnieuw in je eigen chat om deze te downloaden.', 'minomarkt')), $input);
        }

        $order = Order::find($input->orderId);
        if ($order === null) {
            return AdminActionResult::failed(ChatSummary::of(__('Ik kan de bestelling bij deze bon niet meer vinden.', 'minomarkt')), $input);
        }

        try {
            $receipt = $this->receipts->orderData($order, includePersonalData: OrderLines::showsPersonalData($order));
            $document = $this->documents->render(ReceiptDocument::from($receipt), $input->format);
        } catch (DocumentRenderFailed $error) {
            error_log(sprintf('[Mino receipt export] %s', $error->getMessage()));

            return AdminActionResult::failed(ChatSummary::of(__('De bon kon niet worden gemaakt. Probeer het opnieuw of kies het andere formaat.', 'minomarkt')), $input);
        }

        return AdminActionResult::ok($this->describe($input), $input, $document);
    }
}
