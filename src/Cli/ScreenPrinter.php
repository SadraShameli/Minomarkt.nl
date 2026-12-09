<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Action\AdminActionExecutor;
use App\Admin\Action\PermissionGate;
use App\Admin\Audit\AuditLogEntry;
use App\Admin\Audit\AuditOutcome;
use App\Admin\Audit\AuditSubject;
use App\Admin\Screen\ScreenRegistry;
use App\Admin\Screen\ScreenRequest;
use App\Admin\Screen\ScreenRoute;
use App\Cli\Actor\CliActorResolver;

final readonly class ScreenPrinter
{
    private const PAGE_FLAG = 'page';

    public function __construct(
        private ScreenRegistry $screens,
        private AdminActionExecutor $executor,
        private PermissionGate $permissions = new PermissionGate(),
    ) {
    }

    /**
     * @param array<string, string|bool> $assoc
     */
    public function show(ScreenRoute $route, string $argument, array $assoc): void
    {
        $viewer = $this->authorize($route, $assoc);
        if ($viewer === null) {
            return;
        }

        $page = max(1, (int) \WP_CLI\Utils\get_flag_value($assoc, self::PAGE_FLAG, 1)) - 1;
        $built = $viewer->screen->build(new ScreenRequest($viewer->actor, null, $route, $argument, $page));

        $this->recordView($viewer, $built->title, [
            'argument' => $argument,
            'page' => (string) $page,
        ]);

        \WP_CLI::log(ScreenTextRenderer::render($built));
    }

    /**
     * @param array<string, string|bool> $assoc
     */
    public function authorize(ScreenRoute $route, array $assoc): ?ScreenViewer
    {
        $screen = $this->screens->get($route);
        if ($screen === null) {
            \WP_CLI::error(sprintf('Het scherm "%s" is niet geregistreerd.', strtolower($route->name)));

            return null;
        }

        $actor = CliActorResolver::forScreen($assoc, $screen);
        if (!$this->permissions->allows($actor, $screen->minRole())) {
            $denial = sprintf('%s mag dit scherm niet bekijken (vereist: %s).', $actor->displayName, $screen->minRole()->label());
            $this->executor->record(AuditLogEntry::forOutcome(AuditSubject::screen($screen), $actor, AuditOutcome::Denied, $denial));
            \WP_CLI::error($denial);

            return null;
        }

        return new ScreenViewer($screen, $actor);
    }

    /**
     * @param array<string, string> $payload
     */
    public function recordView(ScreenViewer $viewer, string $summary, array $payload = []): void
    {
        $this->executor->record(AuditLogEntry::forOutcome(AuditSubject::screen($viewer->screen), $viewer->actor, AuditOutcome::Success, $summary, $payload));
    }
}
