<?php

namespace App\Support;

use Illuminate\Database\Connectors\MySqlConnector;
use Throwable;

/**
 * The host allows 20 new MySQL connections per second for the whole account and refuses the rest
 * with "[2002] Operation not permitted". Nothing has been sent to the database at that point, so
 * waiting briefly and connecting again is safe. Random waits stop a burst from retrying in step.
 */
class RetryingMySqlConnector extends MySqlConnector
{
    private const MAX_RETRIES = 6;

    public function createConnection($dsn, array $config, array $options)
    {
        for ($retry = 0; ; $retry++) {
            try {
                return parent::createConnection($dsn, $config, $options);
            } catch (Throwable $error) {
                if ($retry >= self::MAX_RETRIES || ! str_contains($error->getMessage(), '[2002] Operation not permitted')) throw $error;
                $this->pause(random_int(250, 1000));
            }
        }
    }

    protected function pause(int $milliseconds): void
    {
        usleep($milliseconds * 1000);
    }
}
