<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Action\AdminActionExecutor;
use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionRegistry;
use App\Admin\Action\AdminActionResult;
use App\Admin\Action\PermissionGate;
use App\Admin\Audit\AuditLogEntry;
use App\Admin\Audit\AuditOutcome;
use App\Admin\Audit\AuditSubject;
use App\Cli\Actor\CliActorResolver;

abstract class AdminActionCommand extends Command
{
    private const DRY_RUN_FLAG = 'dry-run';

    private const CONFIRM_FLAG = 'confirm';

    public function __construct(
        protected readonly AdminActionRegistry $actions,
        protected readonly AdminActionExecutor $executor,
        private readonly PermissionGate $permissions = new PermissionGate(),
    ) {
    }

    /**
     * @param array<string, string|bool> $assoc
     * @param (\Closure(): void)|null    $preview
     */
    protected function perform(AdminActionKey $key, AdminActionInput $input, array $assoc, ?\Closure $preview = null): ?AdminActionResult
    {
        $action = $this->actions->get($key);
        if ($action === null) {
            \WP_CLI::error(sprintf('De actie "%s" is niet geregistreerd.', $key->value));

            return null;
        }

        $dryRun = (bool) \WP_CLI\Utils\get_flag_value($assoc, self::DRY_RUN_FLAG, false);
        $actor = CliActorResolver::forAction($assoc, $action);

        if (!$this->permissions->can($action, $actor)) {
            $this->executor->record(AuditLogEntry::forOutcome(AuditSubject::action($action), $actor, AuditOutcome::Denied, $action->describe($input)->plainText()));
            \WP_CLI::error(sprintf('%s mag "%s" niet uitvoeren (vereist: %s).', $actor->displayName, $key->value, $action->requiredRole()->label()));

            return null;
        }

        \WP_CLI::log($action->describe($input)->plainText());

        if ($preview !== null) {
            $preview();
        }

        if ($dryRun) {
            \WP_CLI::success('Dry run: er is niets gewijzigd.');

            return null;
        }

        if ($action->requiresConfirmation() && !(bool) \WP_CLI\Utils\get_flag_value($assoc, self::CONFIRM_FLAG, false)) {
            \WP_CLI::error('Deze actie vraagt om bevestiging. Bekijk eerst het effect met --dry-run en voer daarna uit met --confirm.');

            return null;
        }

        $result = $this->executor->run($action, $actor, $input);

        if ($result->success) {
            \WP_CLI::success($result->summary->plainText());
        } else {
            \WP_CLI::warning($result->summary->plainText());
        }

        return $result;
    }
}
