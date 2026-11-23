# Workspace role release — November 24, 2026

## Implemented

- Viola Staff role, additive defaults for existing standard roles, repeat-safe release migration. Custom permission grants retained. Role ceilings and business/ownership checks remain enforced server-side.
- Super Admin unrestricted. Manager creates tasks, opens Spaces/Production, views team attendance and global Sponsor. Content Writer creates tasks and opens Spaces.
- Viola Staff sees shared Dashboard/Calendar/clients, filters clients/employees, edits/completes assigned tasks only. Non-admin task edits cannot reassign employee/business. Foreign task mutations denied.
- Designer/Production Calendar work remains scoped. Production/Manager can manage permitted production records. Existing updated_by contributor identifies production row ownership; no new reassignment model introduced.
- Clients retain Viola AI, scoped to linked businesses. AI is otherwise limited to Super Admin/Viola Staff. Memory/Developer remain Super Admin-only. Navigation hides disallowed AI access.
- Client reports/assets/calendar/briefs use linked businesses. Employee controls, Work Timer, Password Manager, Production and Spaces unavailable to Clients. Extra tasks require a linked business; personal reminders force self ownership.
- Notes, profile, notifications, scoped search, reports, briefs, packages/services and Feedback retain their configured universal defaults. Staff brief dashboards read-only; Questionnaire and brief mutations Super Admin-only.
- Password Manager limited to Super Admin/Manager/Viola Staff, encrypted personal accounts. Sponsor available globally to Super Admin/Manager, assigned Meta Pages only for Clients. Tracker own activity for every user, all activity for Super Admin. Administration Super Admin-only under Advanced Features.
- Logo and Social Brief have explicit business links with immediate reassignment/revocation enforcement. Super Admin selects each business. Existing unlinked briefs remain private; business matches are never guessed.

## Release/data handling

Laravel migration 2026_11_24_000001_add_brief_business_and_role_defaults adds nullable brief business FK and additive role defaults. DatabaseSeeder also applies defaults after role creation for fresh installations. Logo adds nullable workspace_client_id and an index at startup. Local Laravel migration applied and Logo restarted successfully.

Use WORKSPACE_RELEASE.md for rollout. No commit, push or live deployment performed. Never overwrite live databases with local fixture/snapshot data. Existing live brief links require correct Super Admin business selection after deployment.

## Verification

- Full Laravel suite 245 tests, 2581 assertions passed.
- Root/Logo TypeScript and Web/Calendar/Logo/AI production builds passed.
- AI security assertions and isolated Logo HTTP authorization/revocation tests passed.
- Mobile fixture checks cover Super Admin, Viola Staff, Client, Manager, Designer, Production and Content Writer. Verified administration visibility, restricted AI navigation, Manager overview filters, Writer creation/Spaces and Production queue access. Browser viewport restored. Fixture data is synthetic and isolated from real accounts.
- Hostinger packaging includes new source, migrations and required seeders, excludes private database/config files. Release artifact validated locally.
