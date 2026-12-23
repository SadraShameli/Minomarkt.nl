<?php

declare(strict_types=1);

namespace App\Admin\Action;

use App\Admin\Actor\AdminRole;
use App\Admin\Report\DocumentRenderFailed;
use App\Admin\Report\DocumentRenderer;
use App\Admin\Report\SalesReportSnapshot;
use App\Admin\Screen\ChatSummary;

final readonly class SalesExportAction extends AbstractAdminAction
{
    public function __construct(private DocumentRenderer $renderer)
    {
    }

    protected function policy(): ActionPolicy
    {
        return new ActionPolicy(
            key: AdminActionKey::SalesExport,
            risk: RiskLevel::ReadOnly,
            role: AdminRole::Staff,
            scope: ConfirmationScope::Actor,
            needsConfirmation: false,
            touchesPersonalData: false,
        );
    }

    /** @param array<string, mixed> $data */
    public function decodeInput(array $data): SalesExportInput
    {
        return SalesExportInput::parse(
            is_string($data['format'] ?? null) ? $data['format'] : '',
            is_string($data['token'] ?? null) ? $data['token'] : '',
        );
    }

    public function inputFrom(ActionArguments $arguments): SalesExportInput
    {
        [$format, $token] = array_pad(explode('.', $arguments->argument, 2), 2, '');

        return SalesExportInput::parse($format, $token);
    }

    public function describe(AdminActionInput $input): ChatSummary
    {
        return ChatSummary::of(__('Verkoopcijfers downloaden', 'minomarkt'));
    }

    public function execute(AdminActionContext $context): AdminActionResult
    {
        $input = $context->input;
        if (!$input instanceof SalesExportInput) {
            throw InvalidAdminActionInput::forField($this->key(), 'input');
        }

        $snapshot = SalesReportSnapshot::load($input->token, $context->actor);
        if ($snapshot === null) {
            return AdminActionResult::failed(ChatSummary::of(__('Deze download is niet beschikbaar. Vernieuw de verkoopcijfers en probeer het opnieuw.', 'minomarkt')), $input);
        }

        try {
            $document = $this->renderer->render($snapshot->document(), $input->format);
        } catch (DocumentRenderFailed $error) {
            error_log(sprintf('[Mino sales export] %s', $error->getMessage()));

            return AdminActionResult::failed(ChatSummary::of(__('Het bestand kon niet worden gemaakt. Probeer het opnieuw of kies het andere formaat.', 'minomarkt')), $input);
        }

        return AdminActionResult::ok($this->describe($input), $input, $document);
    }
}
