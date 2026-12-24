# ADR 0008: The LMS records which tenant owns each EVS video

## Status

Accepted. Amends [ADR 0005](0005-evs-for-video.md); closes F-05.

## Context

ADR 0005 delegates video to euron-video-system (EVS) and accepts that "tenant isolation of
the video library depends on how the operator uses" the single `EVS_API_KEY`. In a
multi-tenant deployment that is not enough:

- `listEvsVideos` returns the whole EVS library to any tenant admin.
- Attaching a lecture checks only that the id looks like an EVS id, so any admin can attach
  any video they can name or list.
- Preview and learner playback mint EVS sessions for whatever id a lecture stores.

A tenant can therefore see, preview and attach another tenant's paid videos. EVS is
single-organisation by design and this repository does not control it, so the boundary has to
live in the LMS.

## Decision

1. **The LMS is the owner of record.** A `tenant_videos` table holds one row per EVS video:
   `id`, `tenant_id`, `evs_video_id` (unique across all tenants), `title`, `status`
   (`UPLOADING`, `PROCESSING`, `READY`, `FAILED`), `source` (`UPLOAD`, `BACKFILL`,
   `OPERATOR`), `created_by`, timestamps. One video has one owner; sharing a video between
   tenants is not supported.
2. **Reads go through the table.** The admin picker lists `tenant_videos` for the caller's
   tenant, never EVS. Attach, resolve and preview of an `EVS` source require a row with
   `tenant_id = req.tenantId`; otherwise the answer is 404, the same as for a missing id, so
   ids cannot be probed across tenants.
3. **Learner playback checks too.** learner-api refuses to mint an EVS session unless the
   lecture's video is owned by the lecture's tenant. This is defence in depth for lectures
   attached before the fix.
4. **Uploads create the row.** Uploads go through admin-api, which asks EVS for an upload,
   inserts the row as `UPLOADING`, and updates `status` from EVS. A video can only be owned
   by the tenant that uploaded it.
5. **Backfill.** A one-time migration assigns each EVS video that lectures already use to the
   tenant of the earliest lecture that references it (`source = BACKFILL`). If lectures of
   more than one tenant reference the same video, the earliest wins and the migration raises
   a NOTICE listing the others; those lectures stop playing until an operator resolves them.
   That is intended: they are the leak. Videos no lecture uses stay unowned and are visible
   only to operators.
6. **Operators can assign.** The console (operator) can set the owner of an unowned video
   (`source = OPERATOR`). A tenant cannot claim an unowned video by id.
7. **Viewer ids do not change** (`tenantId:memberId`, `tenantId:staff:userId`).
8. **Non-EVS sources are unaffected.** `HLS`, `MP4` and `YOUTUBE` are URLs the tenant
   supplies and are not owned resources.

## Consequences

Positive:

- Tenant B cannot list, preview or attach tenant A's video, and a stored id cannot be played
  across tenants.
- The ownership model works with the single platform `EVS_API_KEY`. No EVS change is needed
  for isolation of reads.

Trade-offs:

- Isolation holds only for videos that enter EVS through the LMS or are backfilled. Videos
  uploaded to EVS directly by an operator are unowned until assigned.
- EVS itself still serves any session to any valid key: the LMS is the only gate. Anyone with
  the platform key bypasses it. Keep the key out of tenant reach (it already is).
- Upload through admin-api needs EVS's upload API. This repository's stub does not model it,
  so C-04 must be confirmed against the real EVS contract before it is built.
- One owner per video: a video cannot be reused across tenants without an explicit copy.

## Alternatives considered

- **One EVS account or key per tenant.** The cleanest isolation, but it multiplies
  credentials and cost, and EVS has no organisations today. Left as the later option; the
  table then becomes a cache.
- **Filter the EVS list by a tenant tag.** Needs an EVS change and still leaves attach and
  playback unchecked.
- **Trust staff.** What happens today; fails the first time two institutes share a platform.
