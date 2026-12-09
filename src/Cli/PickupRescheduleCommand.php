<?php

declare(strict_types=1);

namespace App\Cli;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Action\Pickup\PickupRescheduleAction;
use App\Admin\Action\Pickup\PickupRescheduleInput;
use App\Admin\Screen\OrderLines;
use App\Admin\Screen\PlainText;

final class PickupRescheduleCommand extends AdminActionCommand
{
    private const AT_FLAG = 'at';

    private const FORCE_FLAG = 'force';

    private const QUOTES = " \t\"'";

    protected string $name = 'mino pickup reschedule';

    protected string $shortDesc = 'Verzet het afhaalmoment van een bestelling: <nummer> --at="2026-10-03 17:30" (of "morgen 17:30") [--force om een vol tijdslot te overboeken]. Eerst --dry-run, dan --confirm. De klant krijgt geen bericht.';

    public function handle(array $args, array $assoc): void
    {
        $at = trim((string) \WP_CLI\Utils\get_flag_value($assoc, self::AT_FLAG, ''), self::QUOTES);
        $split = strrpos($at, ' ');

        try {
            $input = PickupRescheduleInput::parse(
                (string) ($args[0] ?? ''),
                $split !== false ? substr($at, 0, $split) : '',
                $split !== false ? substr($at, $split + 1) : '',
            );
        } catch (InvalidAdminActionInput $e) {
            \WP_CLI::error(sprintf(
                'Gebruik: wp %s <nummer> --at="2026-10-03 17:30" [--force]%s',
                $this->name,
                $e->reason() !== '' ? ' (' . $e->field() . ': ' . $e->reason() . ')' : '',
            ));

            return;
        }

        if ((bool) \WP_CLI\Utils\get_flag_value($assoc, self::FORCE_FLAG, false)) {
            $input = $input->forced();
        }

        $this->perform(AdminActionKey::PickupReschedule, $input, $assoc, function () use ($input): void {
            $action = $this->actions->get(AdminActionKey::PickupReschedule);
            if (!$action instanceof PickupRescheduleAction) {
                return;
            }

            $assessment = $action->assess($input);
            if ($assessment->isRefused() || $assessment->order === null || $assessment->end === null) {
                \WP_CLI::warning($assessment->refusal);

                return;
            }

            $current = OrderLines::slot($assessment->order);
            \WP_CLI::log(sprintf('Nu: %s', $current !== '' ? $current : 'geen afhaalmoment'));
            \WP_CLI::log(sprintf('Nieuw: %s', PlainText::dateTimeRange($input->start, $assessment->end)));

            if (!$assessment->isFull()) {
                \WP_CLI::log(sprintf('Tijdslot: %d van %d vrij', $assessment->remaining, $assessment->capacity));
            } elseif ($input->force) {
                \WP_CLI::warning(sprintf('Tijdslot vol (%1$d van %1$d): wordt overboekt door --force.', $assessment->capacity));
            } else {
                \WP_CLI::warning(sprintf('Tijdslot vol (%1$d van %1$d): wordt geweigerd. Gebruik --force om te overboeken.', $assessment->capacity));
            }

            \WP_CLI::log('De klant krijgt géén bericht: neem zelf contact op.');
        });
    }
}
