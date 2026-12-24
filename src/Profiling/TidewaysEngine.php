<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class TidewaysEngine implements ProfileEngine
{
    private const string EDGE = '==>';

    private const string RECURSION = '@';

    public function __construct(private ProfileClock $clock)
    {
    }

    public function start(): void
    {
        \tideways_xhprof_enable(TIDEWAYS_XHPROF_FLAGS_NO_BUILTINS | ($this->clock === ProfileClock::Cpu ? TIDEWAYS_XHPROF_FLAGS_CPU : 0));
    }

    public function stop(): ProfileMeasurement
    {
        $column = $this->clock === ProfileClock::Cpu ? 'cpu' : 'wt';
        $own = [];
        $total = [];
        $calls = [];
        foreach (\tideways_xhprof_disable() as $edge => $values) {
            $names = explode(self::EDGE, $edge);
            $micros = $values[$column] ?? 0;
            [$child, $level] = self::split($names[count($names) - 1]);
            $own[$child] = ($own[$child] ?? 0) + $micros;
            $calls[$child] = ($calls[$child] ?? 0) + $values['ct'];
            $total[$child] = ($total[$child] ?? 0) + ($level === 0 ? $micros : 0);
            if (count($names) > 1) {
                [$parent] = self::split($names[0]);
                $own[$parent] = ($own[$parent] ?? 0) - $micros;
            }
        }

        $functions = [];
        foreach ($total as $name => $micros) {
            $functions[FunctionName::withoutServerPath($name)] = new ProfiledFunction(max(0, $own[$name]), $micros, $calls[$name]);
        }

        return ProfileMeasurement::fromFunctions($functions);
    }

    /**
     * @return array{string, int}
     */
    private static function split(string $name): array
    {
        $mark = strrpos($name, self::RECURSION);
        $level = $mark === false ? '' : substr($name, $mark + 1);

        return $mark !== false && ctype_digit($level) ? [substr($name, 0, $mark), (int) $level] : [$name, 0];
    }
}
