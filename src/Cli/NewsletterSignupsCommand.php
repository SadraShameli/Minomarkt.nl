<?php

declare(strict_types=1);

namespace App\Cli;

use App\ThirdParty\Newsletter\SignupQueue;
use App\ThirdParty\Newsletter\SignupStatus;

final class NewsletterSignupsCommand extends Command
{
    protected string $name = 'mino newsletter signups';

    protected string $shortDesc = 'Process due newsletter signups. --entry=<id> processes one entry; --retry resets a failed entry after its cause has been corrected.';

    public function __construct(private readonly SignupQueue $queue = new SignupQueue())
    {
    }

    public function handle(array $args, array $assoc): void
    {
        if (!class_exists(\GFAPI::class)) {
            \WP_CLI::log('Gravity Forms is unavailable; newsletter signups remain queued.');

            return;
        }
        $entryId = (int) \WP_CLI\Utils\get_flag_value($assoc, 'entry', 0);
        $retry = (bool) \WP_CLI\Utils\get_flag_value($assoc, 'retry', false);
        if ($retry && $entryId <= 0) {
            \WP_CLI::error('--retry requires --entry=<id>.');

            return;
        }
        if ($entryId > 0) {
            $status = $this->queue->process($entryId, $retry);
            if ($status === null || $status === SignupStatus::Failed) {
                \WP_CLI::error(sprintf('Entry %d could not be accepted. Inspect its form entry and provider configuration.', $entryId));

                return;
            }
            \WP_CLI::success(sprintf('Entry %d: %s.', $entryId, $status->value));

            return;
        }
        $result = $this->queue->processDue();
        $failed = $result->failedEntryIds;
        foreach ($result->statuses as $id => $status) {
            \WP_CLI::log(sprintf('Entry %d: %s.', $id, $status->value));
            if ($status === SignupStatus::Failed) {
                $failed[] = $id;
            }
        }
        if ($failed !== []) {
            \WP_CLI::error(sprintf('Newsletter entries requiring attention: #%s.', implode(', #', $failed)));

            return;
        }
        \WP_CLI::success(sprintf('Processed %d newsletter entries.', count($result->statuses)));
    }
}
