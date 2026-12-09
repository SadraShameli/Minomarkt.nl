<?php

declare(strict_types=1);

namespace App\Development;

final class DevelopmentProcess
{
    /** @param non-empty-list<string> $command */
    public static function run(array $command, ?string $input = null): string
    {
        $process = proc_open($command, [$input === null ? STDIN : ['pipe', 'r'], ['pipe', 'w'], ['pipe', 'w']], $pipes);
        if (!is_resource($process)) {
            throw new DevelopmentProcessFailed($command[0]);
        }
        if ($input !== null) {
            $written = fwrite($pipes[0], $input);
            fclose($pipes[0]);
            if ($written !== strlen($input)) {
                fclose($pipes[1]);
                fclose($pipes[2]);
                proc_close($process);
                throw new DevelopmentProcessFailed($command[0], 'cannot provide command input');
            }
        }
        $output = stream_get_contents($pipes[1]);
        $errors = stream_get_contents($pipes[2]);
        fclose($pipes[1]);
        fclose($pipes[2]);
        if (proc_close($process) !== 0 || $output === false) {
            throw new DevelopmentProcessFailed($command[0], $errors !== false ? trim($errors) : '');
        }

        return $output;
    }
}
