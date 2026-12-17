# LI05 durable resource store — implementation evidence

Task: 96916ad0-7726-4289-83d5-34f6cf91ad38. Authorized execution inherited from coordinator; no commit, push, deployment or cloud task mutation by this worker. Existing unrelated working-tree changes preserved.

## Changes

- `src-tauri/src/image_resource_store.rs`: private app-data store; exclusive process ownership; 256 KiB fixed-buffer streaming/SHA-256; separate per-import staging; synced immutable content-addressed blobs; SQLite FULL/WAL atomic asset/index and root transactions; distinct original/profile/workingDiff classes; explicit document/project/undo/redo/recovery/transaction roots; atomic multiple-root migration; live binary read leases protect GC; startup clears only abandoned staging and blobs absent from recovered committed index. Committed byte budget 64 GiB (including 1 MiB profile reserve); IO failure is explicit. Source deletion does not delete stored originals.
- `src-tauri/src/image_assets.rs`: successful original-copy jobs bind record/source handle to durable original. Stable raster identity is distinct from fresh runtime identity/session/lease on each reopen. Concurrent old-source preview failure cannot invalidate committed durable source. Display-cache LRU excludes original/profile/diff; protocol read guards retain durable leases. Source previews remain independent of full-file hashing.
- `src-tauri/src/image_commands.rs`, `src-tauri/src/lib.rs`: app-data store startup and typed reopen/root commands, including batch root replacement in one SQLite transaction.
- `src/assets/imageAssetTypes.ts`, `imageAssetClient.ts`, `imageAssetStore.ts`: durable RasterReference, runtime-only URL resolver/subscriptions, lease-aware reopen, recursive nested-document/history ownership discovery and serialized atomic root writes.
- `src/state/editor.tsx`: stable-reference import action and layer field; document/undo/redo ownership integration; legacy source replacement clears or replaces old reference while undo retains it.
- `src/canvas/CanvasScene.tsx`: resolves runtime preview from stable identity without mutating editor state.
- `src/document/projectFormat.ts`: v3 encode/decode refuses persistent references with explicit v4-required error; fingerprint remains stable when runtime previews change.
- `src/assets/imageAssetClient.test.ts`, `src/assets/imageAssetStore.test.ts` plus Rust tests: survival, integrity, cancellation, ownership, independent reopened capabilities and previews.

## Actual checks

- RED: `cargo test --manifest-path src-tauri/Cargo.toml durable_original_survives_external_source_deletion -- --nocapture`: exit 101 before implementation; committed original still returned `source_changed` after deleting external source.
- RED: `npx vitest run src/assets/imageAssetClient.test.ts`: exit 1 before `reopen` implementation; `c.reopen is not a function`.
- `npx vitest run src/assets/imageAssetStore.test.ts src/assets/imageAssetClient.test.ts src/document/projectFormat.test.ts`: exit 0, 33 passed (final log `/tmp/li05-handoff-ts.log`).
- `npm run build`: exit 0 (`/tmp/li05-complete-build.log`), normal bundle/dynamic import warnings.
- `npm run build:desktop`: exit 0 (`/tmp/li05-handoff-build.log`), normal bundle/dynamic import warnings.
- `cargo test --manifest-path src-tauri/Cargo.toml image_ -- --nocapture`: exit 0, 30 passed (`/tmp/li05-verified-rust.log`), including real >200 MB TIFF streaming/copy/hash, independent reopened documents, ICC restart, original survival, roots/GC, cancellation, cleanup, all LI03 image-service tests.
- Real `/tmp/draivio-large-images/200mb-gray.tiff` test uses a >200,000,000-byte fixture and checks per-block cancellation checkpoints, durable hash and reread verification. Isolated debug test passed in 29.02 s (`/tmp/li05-200mb.log`). This is correctness evidence, not a performance target or RSS measurement.
- `cargo test --manifest-path src-tauri/Cargo.toml`: initial implementation run exit 0, 55 passed. Later full parallel run exit 101, 55 passed / 2 failed: pre-existing cloud-account 502 vs 402, and a new store lock reopening race caused by transient fork inheritance. Store Drop now explicitly unlocks after all ResourceStore/read-lease owners finish.
- `cargo test --manifest-path src-tauri/Cargo.toml -- --test-threads=1`: after the lock fix exit 101, 56 passed / 1 failed; sole failure remains pre-existing `cloud_account::tests::local_http_preserves_code_status_and_idempotency_without_echoing_error_text` (502 vs 402). Full suite is not green.
- `npx vitest run src/assets/imageAssetStore.test.ts src/assets/imageAssetClient.test.ts src/document/projectFormat.test.ts src/document/documentWorkspace.test.ts`: earlier expanded check exit 1, 32 passed / 2 failed; existing workspace tests expect demonstration layer count 4, actual 3. Tests were preserved.
- `vibeplan check`: exit 0 (`/tmp/li05-vibe.log`); no pending queued operations; reports existing project-rule template differs.

## Acceptance evidence and remaining limits

- 057da87d-e733-45f2-942d-99ca28c3cd9e: actual rename/delete/reopen exact SHA, source-independent preview after original publication, ICC persistence; original identity is full-file SHA only after copy.
- 826b805e-3620-4f4b-b570-8a784df574fe: runtime preview upgrades preserve contentRevision, projectFingerprint and undo identity; URLs stay outside state/history.
- 90dec004-4fc5-4f2a-b8cf-784eb6ca5fd5: explicit persistent roots, nested undo/redo/smart-object traversal, atomic root movement, recovery/diff protection and live read protection; display eviction does not own originals.
- ee747e08-9390-489b-a58c-7d289b85b4bd: fixed 256 KiB copying, real midcopy cancellation, rejected source mutation, exclusive-owner startup cleanup preserving indexed resources and recovery roots.

This worker does not claim reviewer acceptance. Native packaged application/WebView loading, Windows directory fsync semantics, true process-kill crash injection and RSS profiling were not tested. On Windows the helper does not perform directory fsync; file sync and SQLite FULL are used. Full original integrity hashing happens on explicit reopen's blocking worker, never per preview/tile request; it can delay that reopen. Original-copy jobs retain conservative import transaction roots until caller atomically claims them. Document/history roots are retained after close; recovery/project lifecycle must explicitly replace/release them in LI06 so we do not infer deletion from a process lease. Working-diff publication/root APIs are backend contracts for later editing; no new image-editing path was introduced. v4 portable save/recovery is intentionally pending LI06; old JSON fails explicitly instead of pretending these references are portable files. No large-image importer UI is enabled by LI05 alone; LI04 consumes these APIs.

## Independent-review repair cycle

The coordinator's independent read-only review found four concrete gaps. All were repaired within LI05 scope:

1. Import ownership now uses `image_resource_claim_import`: a single SQLite transaction unions the newly claimed reference into existing owner roots and removes only its import-transaction root. Existing references are preserved; a two-import/GC test verifies both original assets remain readable.
2. Recommitting an existing stable revision now idempotently installs the requested additional owner. The new regression failed before the repair because GC removed the asset after its first owner was released; it passes after repair.
3. `import-raster-reference` executes after the existing authoritative CMYK guard. Regression verifies RGB import cannot change CMYK layers or undo.
4. External 200 MB TIFF verification is explicitly `#[ignore]` in ordinary Rust test runs. The regular bounded-copy/cancellation tests generate their own 5 MiB fixture using fixed chunks. The optional real-file test is run explicitly with `--ignored`; a skipped/ignored external test is never counted as passed by a normal suite.

Additional ownership fixes: live background image jobs retain the durable read lease through native worker completion. A final parallel test exposed a separate restart-test assumption: observing terminal job status does not mean the background closure has released its service Arc. Restart tests now wait for observed store ownership to fall to the single local owner before simulating process restart; production still refuses another live owner with `storage_busy`. This preserves the actual ownership boundary instead of weakening the store lock.

Repair RED checks: `npx vitest run src/assets/imageAssetStore.test.ts` exit 1, two expected failures (claim transport contract and CMYK mutation); `cargo test --manifest-path src-tauri/Cargo.toml repeated_original_commit_installs_additional_owner -- --nocapture` exit 101, expected GC count 0 vs actual 1.

Repair GREEN checks: `cargo test --manifest-path src-tauri/Cargo.toml image_ -- --nocapture` exit 0, 31 passed / 1 ignored (`/tmp/li05-review-fixed-rust.log`); `npx vitest run src/assets/imageAssetStore.test.ts src/assets/imageAssetClient.test.ts src/document/projectFormat.test.ts` exit 0, 34 passed (`/tmp/li05-review-fixed-ts.log`); `npm run build:desktop` exit 0 (`/tmp/li05-review-fixed-build.log`). The ignored case is the explicitly external 200 MB test.

Final review checks after repair: explicit real-file `cargo test --manifest-path src-tauri/Cargo.toml real_200mb_fixture_streams_through_fixed_size_buffers -- --ignored --nocapture` exit 0, 1 passed in 28.97 s (`/tmp/li05-review-real-200mb.log`); complete main `cargo test --manifest-path src-tauri/Cargo.toml` exit 101, 57 passed / 1 failed / 1 ignored, sole failure is unchanged cloud-account 502 vs 402 (`/tmp/li05-review-final-full-rust.log`). Latest ordinary `npm run build` exit 1 due to an unrelated concurrently changed `src/creation/ComposerLayout.test.tsx:22`: TS2769 `exact` does not exist in `ByRoleOptions` (`/tmp/li05-review-final-build.log`). This worker did not modify that test; the coordinator was notified. The immediately preceding desktop build after the LI05 repairs passed.

The LI03 independent host harness was also checked. Its first run failed with unresolved `crate::image_resource_store`, which LI05 now imports. Added the same source module path to `src-tauri/image-worker/host-tests/src/lib.rs` and the existing production `rusqlite 0.38` bundled dependency to that harness's Cargo manifest/lock. This is compatibility repair of the original test entrypoint, not duplicated store implementation.

Host harness final: `cargo test --manifest-path src-tauri/image-worker/host-tests/Cargo.toml` exit 0, 26 passed / 1 explicitly optional external-fixture test ignored (`/tmp/li05-host-green.log`). `git diff --check` for scoped tracked changes exit 0. Code is frozen for coordinator review; no cloud report/acceptance mutation was submitted by this worker.

## Final quality-review repair: stable import ownership

Quality review found that requesting `original` on a reopened asset installed a transaction root under its fresh runtime asset ID, whereas `claim_import` releases roots by stable `RasterReference.assetId`. Changed the publication owner key to the stable reference asset ID. No other production behavior changed in this final repair.

Added real-service regression `reopened_original_uses_stable_import_root_and_releases_all_content`: import/copy → claim → dispose → reopen with independent runtime identity → original again → claim → release document/undo/redo roots → dispose → GC deletes exactly one original → restart store → no descriptor or blob remains. Before the fix, the test failed because GC deleted zero resources; the unclaimable runtime transaction root kept the original alive.

- RED `cargo test --manifest-path src-tauri/image-worker/host-tests/Cargo.toml reopened_original_uses_stable_import_root_and_releases_all_content -- --nocapture`: exit 101, actual GC count 0 vs expected 1 (`/tmp/li05-stable-root-red.log`).
- GREEN same command: exit 0, 1 passed (`/tmp/li05-stable-root-green.log`).
- Affected integration `cargo test --manifest-path src-tauri/Cargo.toml image_ -- --nocapture`: exit 0, 32 passed / 1 explicitly optional external-fixture test ignored (`/tmp/li05-quality-final-image.log`).
- Scoped `git diff --check -- src-tauri/src/image_assets.rs`: exit 0.

Only `src-tauri/src/image_assets.rs` and this evidence file changed in the final quality-review repair. All implementation files are frozen for coordinator acceptance review. Previously recorded v4/recovery, real GUI/packaging, Windows fsync and full-suite baseline limitations remain.
