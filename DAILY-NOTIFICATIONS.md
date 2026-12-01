# Daily staff notifications
Timezone: Asia/Baghdad (Erbil). Every day, including Fridays.

morning: 10:10, viola-staff

design: 18:00, designer

production: 18:00, production-team

manager: 18:00, manager

tomorrow: 22:00, viola-staff

## Edit or stop later
Use daily-notifications-template.json as the editable template.
- enabled: false stops that message.
- title: notification heading.
- description: notification body.
- time: 24-hour Baghdad time.
- role: active members of that role, excluding clients.

Active production file:
~/.viola-workspace/code/clients__calendar/cc_mtr_1/daily-notifications.json

Back up the active file before replacing it. Validate JSON and use an atomic rename.
Keep all five IDs unchanged. No restart required. Invalid JSON stops delivery.
The local Notifications page also has a Kurdish editor with individual on/off
switches; that editor is not yet published to production.

Cron: php artisan workspace:daily-staff-notifications every minute.
A persistent date/template key prevents duplicates. Five-minute delivery window;
older reminders are not backfilled. Push uses existing subscriptions only.
