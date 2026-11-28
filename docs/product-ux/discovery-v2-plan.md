# Discovery V2 — implementation plan

Release follow-up: the user subsequently authorized staging deployment. See [the staging release receipt](discovery-v2-staging-release-2026-11-17.md); the local-only scope below records the original planning phase.

Base: `staging` / `506d3ca`, application AA deployed from `46957d5`. New branch: `codex/discovery-v2`. Current production/staging migrations through `20261117000300` are immutable. V2 is local implementation/QA; no hosted migrations, seed, push-to-staging or deployment without a subsequent release instruction.

The supplied V2 specification begins midway through section 4 and includes sections 5–11; the repeated clarification contains the same excerpt. Requirements that are present are binding. Work proceeds without inventing missing clauses: core sport/time/skill/area/map entries are visible on first screen; desktop map can open beside results and remains one interactive instance, while mobile uses an area-only editor. No persistent map in the global app layout.

## A — baseline

Read existing AA plan/acceptance/release and source. Capture local current AA at 1440 and 390×844 on controlled fixtures, including unselected sport, badminton selection, skill picker and map. Keep dataset/viewport consistent for after images. Reproduce hidden skill entry, implicit first format in `emptyAssessment`, double-Apply path and ambiguous remove chips. Existing staging lacks venues for five sports; do not alter real catalog to decorate screenshots.

## B/D — search contract before UI

Keep the full `SportAssessment` write schema and existing `SportDomainFilter`/RPC behavior for profile/Finder compatibility. Introduce a separate versioned game `SearchCriteria` with required sport, optional discipline, optional explicit format set, optional namespaced rating range, optional metric bounds, contexts and purpose. Empty/omitted predicates do not mean record `unknown` or `any`. Picker opening/closing cannot create criteria, queries, cursors or history entries.

Shared badminton community rating is comparable across singles/doubles through catalog-defined OR predicates, with the same system/version/source/discipline. DUPR has separate singles/doubles rating: require an explicit format before the range can be submitted. Pool/Carom never compare by letter alone. Unknown/legacy can be included only by a separate labelled option when rating is active; open-all-level games match a requested range; newcomer-only games do not imply a numeric level. Metrics remain usable for running/cycling/swimming without a rating system, with blank initial inputs, explicit units, mm:ss parsing and overlap semantics.

Add SQL validator/matcher functions and compatibility readiness in a **new additive migration**. Keep old signatures and gate false behavior. SQL and sample filtering use the same predicates; cursor/cache fingerprint includes canonical sorted criteria and version. Add strict write consistency checks for `game_choices.format` versus assessment format, preserving old rows without destructive conversion (new constraints/wrappers must not silently rewrite legacy data). Test policy explicitly before considering UI done.

## C — scoped pickers and composition

One applied filter owner in Explore. Each picker owns only its draft: skill patches criteria; time patches time; area patches area/label/related selection. No full filter snapshot can overwrite another picker's current values. Core entries are outside Lọc thêm. Single dialog/popover at a time, native controls for keyboard/typeahead where useful, one local Apply for a range. Applied chips have a separate edit button and remove button; remove is per criterion. Changing sport resets incompatible sport predicates only; source Sân hides game-time/player-skill controls.

One map instance: desktop inline map/results when open; mobile area-only dialog. Pan/zoom changes camera only. Draft pin/radius requires Áp dụng khu vực; hide applied markers while draft differs, with loaded-pages scope note. Default camera fits loaded public venue points; without points use a named configured catalog anchor, never infer GPS or auto-apply camera bounds. Locate stays next to zoom; exact self GPS remains ephemeral and separate from rounded search center. No Toàn Việt Nam functional control/footer; use Chọn khu vực, Bỏ giới hạn khu vực, named center, and Quanh vị trí của tôi only after explicit location action.

Compact neutral discovery composition, dark green accents, restrained cards, consistent 44px primary targets, semantic status, reduced motion and responsive widths. Avoid changing unrelated Admin/User workflows or rebuilding every shared component. Profile/Finder assessment editors keep their existing full-data requirements.

## E — verification, evidence, handoff

- TS/SQL parity: no-filter, optional format, same-level single/double example, rating namespace/version/source, open/newcomers/unknown/legacy, partial quantitative bounds, pace ordering, invalid server input, write format conflicts, cursor canonicalization.
- Browser: entries visible before advanced; one picker to badminton range; no activation checkbox/single-system selector; opening/cancel unchanged request/count/history; local Apply once; independent removal/scope patch; sport/source changes; null center/pan/draft markers; Back/Forward/detail/scroll/refresh/paging/stale responses.
- 360/390/768/1024/1440, light/dark, native 200% zoom, keyboard/Escape/focus, reduced motion, single mounted map and usable fallback. Verify shared Players/Account/Activity/Inbox views with existing regression suite.
- Required `pnpm typecheck`, `pnpm build`, `pnpm test` plus existing HTTP/PostGIS/browser scripts. Preserve security assertions, report missing environment as blocked/skipped rather than PASS.
- Before/after images at equal viewport/data and a short local recording: sport → skill → day → map → apply → detail → Back. No real participation requests.
- Report separately functional correctness, visibility/discoverability and visual review. No human usability, conversion or performance claim without measurement.

Rollback: leave deployed AA unchanged throughout local work. For a later authorized V2 release, install additive migration with V2 readiness inactive, deploy compatible app, then enable only after preflight. Turn V2 gate off before returning to AA; retain user data, old validators and RPCs. Never edit a deployed migration or expose private location/profile data.
