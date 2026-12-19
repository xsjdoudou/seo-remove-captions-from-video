# Large-video segmentation requirements

## Problem and scope

Tencent SmartErase is unreliable for some larger source files. The backend needs to keep one user-visible job while dividing a large processing source into smaller chronological clips, processing every clip independently, and joining the processed clips into one downloadable result.

This change is backend-only. It does not add a new upload flow or expose individual clips to the browser.

## User stories

1. As a user, I can upload a video larger than 20 MiB and receive one processed video without manually splitting it.
2. As an operator, I can restart the API while a segmented job is running without resubmitting completed clips or losing Tencent task IDs.
3. As a paying user, I am charged for the original logical video once, not once per internal clip.

## Acceptance criteria

### R1 — Decide whether segmentation is needed

- When the media file that will be sent to Tencent is smaller than 20 MiB, the pipeline shall retain the existing single-task behavior.
- When that media file is 20 MiB or larger, the pipeline shall create chronological clips before calling Tencent.
- The pipeline shall ensure every clip sent to Tencent is strictly smaller than 20 MiB.
- The pipeline may create two, four, or more clips as needed; the number of clips shall be determined by the actual encoded clip sizes rather than being limited to a fixed count.

### R2 — Preserve processing options

- When a job is segmented, the pipeline shall apply the job's selected Auto or Box mode to every clip.
- When a job has a selected output resolution, the pipeline shall preserve that resolution behavior for the complete result.
- When a source contains audio, the pipeline shall preserve audio and synchronization across clip boundaries.

### R3 — Process and persist every clip

- When clips have been created, the pipeline shall submit each clip as a separate Tencent task with a distinct idempotency session ID.
- After each submission or completed download, the pipeline shall persist the clip path, Tencent task ID, status, and downloaded result path.
- When the API process restarts, the pipeline shall resume from the persisted clip state without resubmitting clips that already have a Tencent task ID and without re-downloading completed clips.
- The user-visible job shall remain one active job while any clip is pending, processing, or downloading.

### R4 — Produce one final result

- When all Tencent clip tasks succeed, the pipeline shall concatenate their processed outputs in original chronological order.
- The final video shall contain no intentional gap, overlap, or reordering at clip boundaries.
- The final result shall be a browser-playable MP4 and shall continue to use the existing result and download URLs.
- The pipeline shall mark the logical job completed only after the merged result has been written successfully.

### R5 — Failure and cleanup

- If splitting, any Tencent clip task, any clip download, or final concatenation fails, the pipeline shall mark the logical job failed with a user-safe error.
- When a billable logical job fails, the existing reservation shall be refunded once; internal clips shall not create additional reservations.
- When a job is deleted or expires, the cleanup process shall remove its source, clip inputs, downloaded clip outputs, temporary concat files, and final result.
- Temporary partial files shall not be treated as valid resumable outputs.

### R6 — Compatibility and observability

- Existing jobs that only contain the legacy single `taskId` shall remain resumable and downloadable.
- The pipeline shall log clip count and per-clip submission/completion events without logging credentials or signed output URLs.
- Existing API response fields shall remain compatible; clip paths, Tencent task IDs, and signed URLs shall not be exposed to the browser.

## Business rules and assumptions for confirmation

- `20 MiB` means `20 * 1024 * 1024` bytes. A safety margin may be used while encoding, but the hard validation is strictly below this value.
- The threshold applies to the actual file handed to Tencent after any requested resolution conversion. This guarantees every Tencent input URL is below the limit even if conversion changes file size.
- Clips may be processed sequentially to keep resource use and Tencent concurrency predictable. Parallel processing is not required for the first version.
- The existing upload limit, duration limit, rate limiting, retention policy, and credit calculation continue to apply to the original logical video.

## Non-goals

- Showing individual clip progress or task IDs in the UI.
- Allowing users to download individual processed clips.
- Changing Tencent regions, templates, billing prices, or upload limits.
- Retrying a terminal Tencent `FAIL` as a new paid task automatically.
