<?php

namespace Tests\Unit;

use App\Support\RetryingMySqlConnector;
use PDO;
use PDOException;
use Tests\TestCase;

class RetryingMySqlConnectorTest extends TestCase
{
    private function connector(int $failures, string $message): RetryingMySqlConnector
    {
        return new class($failures, $message) extends RetryingMySqlConnector {
            public int $attempts = 0;
            public array $pauses = [];
            public function __construct(private int $failures, private string $message) {}
            protected function createPdoConnection($dsn, $username, #[\SensitiveParameter] $password, $options)
            {
                if ($this->attempts++ < $this->failures) throw new PDOException($this->message);
                return new PDO('sqlite::memory:');
            }
            protected function pause(int $milliseconds): void { $this->pauses[] = $milliseconds; }
        };
    }

    public function test_the_app_uses_the_retrying_connector(): void
    {
        $this->assertInstanceOf(RetryingMySqlConnector::class, $this->app->make('db.connector.mysql'));
    }

    public function test_a_connection_refused_by_the_host_limit_is_retried_after_a_wait(): void
    {
        $connector = $this->connector(3, 'SQLSTATE[HY000] [2002] Operation not permitted');
        $this->assertInstanceOf(PDO::class, $connector->createConnection('x', [], []));
        $this->assertSame(4, $connector->attempts);
        $this->assertCount(3, $connector->pauses);
        $this->assertGreaterThanOrEqual(250, min($connector->pauses));
    }

    public function test_it_gives_up_when_the_limit_persists(): void
    {
        $connector = $this->connector(99, 'SQLSTATE[HY000] [2002] Operation not permitted');
        try {
            $connector->createConnection('x', [], []);
            $this->fail('Expected the refusal to surface.');
        } catch (PDOException) {
            $this->assertSame(7, $connector->attempts);
        }
    }

    public function test_other_errors_are_not_delayed(): void
    {
        $connector = $this->connector(99, 'SQLSTATE[HY000] [1045] Access denied');
        try {
            $connector->createConnection('x', [], []);
            $this->fail('Expected the error to surface.');
        } catch (PDOException) {
            $this->assertSame(1, $connector->attempts);
            $this->assertSame([], $connector->pauses);
        }
    }
}
