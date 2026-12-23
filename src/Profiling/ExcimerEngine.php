<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class ExcimerEngine implements ProfileEngine
{
    private const int MAX_DEPTH = 250;

    private \ExcimerProfiler $profiler;

    public function __construct(ProfileClock $clock, private int $periodMs)
    {
        $this->profiler = new \ExcimerProfiler();
        $this->profiler->setPeriod($periodMs / 1000);
        $this->profiler->setEventType($clock === ProfileClock::Cpu ? EXCIMER_CPU : EXCIMER_REAL);
        $this->profiler->setMaxDepth(self::MAX_DEPTH);
    }

    public function start(): void
    {
        $this->profiler->start();
    }

    public function stop(): ProfileMeasurement
    {
        $this->profiler->stop();

        $stacks = [];
        foreach (explode("\n", FunctionName::withoutServerPath($this->profiler->getLog()->formatCollapsed())) as $line) {
            $end = strrpos($line, ' ');
            if ($end === false) {
                continue;
            }
            $stack = substr($line, 0, $end);
            $stacks[$stack] = ($stacks[$stack] ?? 0) + (int) substr($line, $end + 1) * $this->periodMs * 1000;
        }

        return ProfileMeasurement::fromStacks($stacks);
    }
}
