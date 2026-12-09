<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Action\AdminActionExecutor;
use App\Admin\Action\AdminActionKey;
use App\Admin\Action\AdminActionRegistry;
use App\Admin\Action\Chat\WebhookResyncInput;
use App\Admin\Action\Chat\WebhookResyncOutcome;
use App\ThirdParty\Notifications\Chat\ChatEndpointStatus;
use App\ThirdParty\Notifications\Chat\ChatWebhookRegistrar;

final class ChatWebhookCommand extends AdminActionCommand
{
    private const STATUS = 'status';

    private const SYNC = 'sync';

    protected string $name = 'mino chat webhook';

    protected string $shortDesc = 'Webhooks van alle chatplatforms: "status" of "sync" (ook commandomenu en forumtopics).';

    /**
     * @param list<ChatWebhookRegistrar> $registrars
     */
    public function __construct(
        AdminActionRegistry $actions,
        AdminActionExecutor $executor,
        private readonly array $registrars,
    ) {
        parent::__construct($actions, $executor);
    }

    public function handle(array $args, array $assoc): void
    {
        $mode = $args[0] ?? self::STATUS;

        if ($mode === self::STATUS) {
            $endpoints = [];
            foreach ($this->registrars as $registrar) {
                array_push($endpoints, ...$registrar->status());
            }
            $this->print($endpoints);

            return;
        }

        if ($mode !== self::SYNC) {
            \WP_CLI::error(sprintf('Gebruik: wp %s %s|%s', $this->name, self::STATUS, self::SYNC));

            return;
        }

        $result = $this->perform(AdminActionKey::WebhookResync, new WebhookResyncInput(), $assoc);
        if ($result !== null && $result->outcome instanceof WebhookResyncOutcome) {
            $this->print($result->outcome->endpoints);
        }
    }

    /**
     * @param list<ChatEndpointStatus> $endpoints
     */
    private function print(array $endpoints): void
    {
        if ($endpoints === []) {
            \WP_CLI::warning('Geen actieve chatkanalen met een webhook-secret gevonden.');

            return;
        }

        foreach ($endpoints as $endpoint) {
            \WP_CLI::log($endpoint->describe());
            \WP_CLI::log('  ' . $endpoint->url);
        }
    }
}
