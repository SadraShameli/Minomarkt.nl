<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class ProfileSwitch
{
    private const string STARTED_FORMAT = '[Mino Profiler] Switched on until %s UTC for %s%% of the requests.';

    private const string STOPPED = '[Mino Profiler] Switched off.';

    public function __construct(
        private SessionStore $sessions = new SessionStore(),
    ) {
    }

    public function start(ProfileSession $session): void
    {
        $store = ProfileStore::fromEnvironment();
        $store->prepare();
        $store->deleteOlderThan($session->startedAt);
        $this->sessions->save($session);
        if ($this->sessions->current()?->run !== $session->run) {
            throw new ProfileStorageFailed('the switch could not be saved in the database');
        }
        error_log(sprintf(self::STARTED_FORMAT, gmdate('Y-m-d H:i', $session->endsAt), $session->share));
    }

    public function stop(): bool
    {
        $isOpen = $this->sessions->current() !== null;
        $this->sessions->clear();
        if ($isOpen) {
            error_log(self::STOPPED);
        }

        return $isOpen;
    }
}
