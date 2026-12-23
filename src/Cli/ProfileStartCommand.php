<?php

declare(strict_types=1);

namespace App\Cli;

use App\Profiling\EngineKey;
use App\Profiling\ProfileClock;
use App\Profiling\ProfileSession;
use App\Profiling\ProfileStorageFailed;
use App\Profiling\ProfileSwitch;
use App\Profiling\RequestKind;

final class ProfileStartCommand extends Command
{
    protected string $name = 'mino profile start';

    protected string $shortDesc = 'Zet de snelheidsmeting tijdelijk aan. [--minutes=15] (hoogstens 1440) [--share=2] (procent van de aanvragen) [--kind=page|admin|ajax|wc-ajax|rest|login|cron|cli] [--min-ms=0] [--period=2] (milliseconden tussen twee steekproeven) [--clock=wall|cpu]';

    public function __construct(private readonly ProfileSwitch $switch = new ProfileSwitch())
    {
    }

    public function handle(array $args, array $assoc): void
    {
        $engine = EngineKey::available();
        if ($engine === null) {
            \WP_CLI::error('Deze server heeft geen meetmodule (excimer of tideways_xhprof). Er is niets aangezet.');

            return;
        }

        $rawKind = (string) \WP_CLI\Utils\get_flag_value($assoc, 'kind', '');
        $kind = RequestKind::tryFrom($rawKind);
        $clock = ProfileClock::tryFrom((string) \WP_CLI\Utils\get_flag_value($assoc, 'clock', ProfileClock::Wall->value));
        if ($clock === null || ($rawKind !== '' && $kind === null)) {
            \WP_CLI::error(sprintf('Kies --clock=wall of cpu, en --kind=%s.', implode(', ', array_column(RequestKind::cases(), 'value'))));

            return;
        }

        $session = ProfileSession::open(
            time(),
            wp_get_environment_type(),
            $this->number($assoc, 'minutes', ProfileSession::DEFAULT_MINUTES, 1, ProfileSession::MAX_MINUTES),
            $this->share($assoc),
            $kind,
            $this->number($assoc, 'min-ms', 0, 0, PHP_INT_MAX),
            $this->number($assoc, 'period', ProfileSession::DEFAULT_PERIOD_MS, 1, ProfileSession::MAX_PERIOD_MS),
            $clock,
        );

        try {
            $this->switch->start($session);
        } catch (ProfileStorageFailed $error) {
            \WP_CLI::error('De map voor de metingen is niet bruikbaar: ' . $error->getMessage());

            return;
        }

        \WP_CLI::success(sprintf('De meting %s loopt tot %s voor %s%% van de aanvragen, met %s.', $session->run, (string) wp_date('d-m-Y H:i', $session->endsAt), $session->share, $engine->value));
    }

    /**
     * @param array<string, string|bool> $assoc
     */
    private function number(array $assoc, string $flag, int $default, int $minimum, int $maximum): int
    {
        $value = filter_var(\WP_CLI\Utils\get_flag_value($assoc, $flag, (string) $default), FILTER_VALIDATE_INT, ['options' => ['min_range' => $minimum, 'max_range' => $maximum]]);
        if (!is_int($value)) {
            \WP_CLI::error(sprintf('--%s moet een heel getal van %d tot %d zijn.', $flag, $minimum, $maximum));
        }

        return (int) $value;
    }

    /**
     * @param array<string, string|bool> $assoc
     */
    private function share(array $assoc): float
    {
        $value = filter_var(\WP_CLI\Utils\get_flag_value($assoc, 'share', (string) ProfileSession::DEFAULT_SHARE), FILTER_VALIDATE_FLOAT);
        if (!is_float($value) || $value < ProfileSession::MIN_SHARE || $value > ProfileSession::MAX_SHARE) {
            \WP_CLI::error(sprintf('--share moet een getal van %s tot %s zijn.', ProfileSession::MIN_SHARE, ProfileSession::MAX_SHARE));
        }

        return (float) $value;
    }
}
