<?php

return [
    'workspace_support' => [
        'logo_database' => env('WORKSPACE_LOGO_DATABASE', base_path('../../logo-viola/data/logo-questionnaire.sqlite')),
        'staff_automation' => env('VIOLA_STAFF_AUTOMATION', true),
        'phone' => env('VIOLA_SUPPORT_PHONE'),
        'email' => env('VIOLA_SUPPORT_EMAIL'),
    ],


    // Empty: /bio-link on this app's own address.
    'bio_link' => ['url' => env('BIO_LINK_URL')],

    'weatherkit' => [
        'team' => env('WEATHERKIT_TEAM_ID'),
        'service' => env('WEATHERKIT_SERVICE_ID'),
        'key' => env('WEATHERKIT_KEY_ID'),
        'private_key_path' => env('WEATHERKIT_PRIVATE_KEY_PATH'),
    ],
    // Free key from api.openverse.org: without it only about ten song searches a day.
    'openverse' => ['id' => env('OPENVERSE_CLIENT_ID'), 'secret' => env('OPENVERSE_CLIENT_SECRET')],
    // Files of the chats in the outside store (ChatVault.php). Without a program and its folder everything stays on this server.
    'chat_files' => [
        'program' => env('CHAT_VAULT_PROGRAM'), 'home' => env('CHAT_VAULT_HOME'),
        // Three switches: new files are copied out; copied files leave the shelf; the new apps may send big ones.
        'copy' => env('CHAT_FILES_COPY', false), 'clear' => env('CHAT_FILES_CLEAR', false), 'big' => env('CHAT_FILES_BIG', false),
        'shelf_days' => (float) env('CHAT_FILES_SHELF_DAYS', 7), 'shelf_gb' => (float) env('CHAT_FILES_SHELF_GB', 15),
        // Above this much on the shelf and on its way, files over 100 MB have to wait.
        'budget_gb' => (float) env('CHAT_FILES_BUDGET_GB', 30),
        // Up to here an older file is fetched whole; a larger one is passed on while it arrives.
        'fetch_mb' => 20, 'wait_seconds' => 5, 'worker_video_mb' => 300,
    ],
    'client_assets' => ['video_tools' => env('CLIENT_ASSETS_VIDEO_TOOLS')],

    'attendance' => [
        'cache_seconds' => (int) env('ATTENDANCE_CACHE_SECONDS', 15),'token' => env('ATTENDANCE_API_TOKEN'), 'punch_token' => env('ATTENDANCE_PUNCH_TOKEN'), 'management_token' => env('ATTENDANCE_MANAGEMENT_TOKEN')],

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    // Native iOS app (Viola Workspace) push via Apple Push Notification service.
    'apns' => [
        'key_id' => env('APNS_KEY_ID'),
        'team_id' => env('APNS_TEAM_ID', 'JPWTHSKGZQ'),
        'topic' => env('APNS_TOPIC', 'com.violakrd.workspace'),
        'key_path' => env('APNS_KEY_PATH', storage_path('app/apns/AuthKey.p8')),
        'production' => env('APNS_PRODUCTION', true),
    ],

    // Native Android app (Viola) push via Firebase Cloud Messaging HTTP v1.
    'fcm' => [
        'credentials' => env('FCM_CREDENTIALS', storage_path('app/fcm/service-account.json')),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    // Place search for story locations. Another Nominatim server can be set here without changing code.
    'places' => [
        'url' => env('PLACES_URL', 'https://nominatim.openstreetmap.org'),
        'agent' => env('PLACES_AGENT', 'StoryPlaces/1.0'),
    ],

    'error_alerts' => [
        'chat_id' => env('ERROR_ALERT_TELEGRAM_CHAT_ID'),
    ],

];
