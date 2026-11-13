# Chat delivery checklist

- [x] Rich Markdown typography: headings, lists, tables, code, links, blockquotes
- [x] Copy prompts/responses: hover/focus desktop; visible touch controls
- [x] Existing clipboard file/image upload retained
- [x] Memory-save API returns exact saved summary
- [ ] Preview memory summary before committing; verify real save after AI restart
- [ ] Click-to-load safe YouTube embeds/link cards (no arbitrary server URL fetch)
- [x] Accessible rename modal replacing native prompt (web build passed; browser verification pending)
- [ ] Edit messages with explicit branch/regenerate semantics
- [ ] Fork conversation preserving attachments and ownership
- [ ] Long-chat pagination/context compaction preserving original history
- [ ] Per-conversation artifact files: validation, ownership, AI tools
- [ ] Collapsible right-side sandbox preview, downloads, error reporting
- [ ] Audit deletion buttons across all embedded apps; shared visual treatment
- [ ] Regression checks plus real UI tests: desktop/mobile, errors, cancellation

Security: untrusted artifact code must not access workspace origin/session or execute on host. Existing unrelated changes must remain intact. No real deletions during tests without confirmation.

Progress: memory endpoint now supports non-writing preview and honors active model grants/defaults instead of a hard-coded model. The review dialog now submits a signed copy of the exact summary. Live save and cancel verification remain pending.

Conversation forks now copy the selected prefix and its attachments into a separate owned chat. Live verification remains pending. Link cards and click-to-load YouTube embeds passed URL checks and the web build; browser playback remains pending.

Prompt editing now opens a separate branch with the earlier messages and the selected prompt and attachments ready to revise and resend. Web and AI builds passed; live verification pending.

Workspace chat now opens with the latest 40 messages and loads earlier history on demand. Browser scroll and page-boundary verification remain pending, as does model context compaction.

Added the chat artifact database migration and owner-only list/read/write API. The migration has not been applied. Model tools, preview, and runtime verification remain pending.

Chat model tools now list, read and save files in the current owned conversation. AI build passed; migration and live checks remain pending.

Chat files panel now supports source, download, and opt-in standalone HTML preview in a sandbox. Web build passed; multi-file previews and live checks remain pending.

HTML preview now resolves direct sibling stylesheet and script references through the current chat API. Web build passed; browser execution and isolation checks remain pending.

Converted native destructive prompts in Logo Brief, Branding Presentation and Monthly Report. Script syntax checks and Logo build passed. Browser cancellation and existing custom-dialog audit remain pending.

Applied only the artifact SQL to the local MySQL database; the pre-existing local schema has no recorded migration history. Verified file create/read and conversation cascade in a rolled-back fixture transaction. HTTP authorization and browser checks remain pending.

A fresh AI production build passed local HTTP health and anonymous artifact list/read/write denial (node scripts/check-artifact-http.mjs). Signed-in owner and cross-account checks remain pending.

Real local HTTP owner test passed via credential login on loopback port 3092 with Workspace SSO disabled for that test process only. Verified create/list/read, invalid filename rejection, cross-account read/write denial, and unchanged content; disposable fixtures cleaned up. Browser and Workspace SSO checks remain open.

Signed-in HTTP regression also verified 83 messages over three cursor pages with timestamp ties, fork/edit prefixes, cross-account fork denial, and preserved source history. Browser behavior and copied attachment bytes still need checks.

Signed-in regression now verifies separate attachment IDs and storage, exact downloaded bytes, fork message association, editable draft association, and cross-account download denial. Clipboard UI still needs browser verification.

Live provider memory regression passed: preview wrote nothing, tampered and cross-account approvals failed, confirmed notes matched the preview exactly. Browser cancel interaction remains unverified.

Live model artifact regression passed: the configured model called artifact_save and artifact_read in an owned fixture chat, and the owner API returned the saved HTML. The fixture was cleaned up. Browser preview verification remains open.

Signed-in HTTP upload regression passed with a generated PNG: exact bytes returned to owner and other-account upload/download denied. Actual browser paste gesture remains pending.

Audit: Calendar Spaces, Users, Roles, Clients and task deletion already use confirmation UI. Added missing confirmation to standalone AI developer key revocation. Bio Link profile import and Social Brief link rotation still use native prompts; review remaining actions and browser behavior.

Bio Link profile replacement and Social Brief URL rotation now use custom dialogs. Browser cancellation checks remain open.

Monthly Report roster replacement now uses the custom destructive action dialog. Calendar board node removals already confirm; connection cuts are unlink actions and leave both nodes intact. Browser confirmation checks remain pending.

Artifact preview strips declarative refresh, external link navigation, nested documents, and non-stylesheet link hints before rendering. Script-driven frame self-navigation and live browser behavior still need verification; no claim of complete network isolation.

Copy actions now attempt a selection-based fallback on HTTP and report when both clipboard methods fail. Web build passed; browser clipboard checks remain open.
