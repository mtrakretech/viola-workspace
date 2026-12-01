<?php

namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;

abstract class TestCase extends BaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        // Page feature requests use the same context as the workspace frames.
        $this->withHeader('Sec-Fetch-Dest', 'iframe');
        \Illuminate\Support\Facades\Http::preventStrayRequests();
    }
}
