# Large-video segmentation design

## Architecture

The existing `Pipeline` remains the owner of the user-visible job. A job below
the Tencent input limit keeps its legacy `taskId` fields and follows the current
single-task path. A job at or above the limit receives a `segments` array in the
same JSON job record. Each segment stores its local input path, Tencent task id,
status, and downloaded output path. Segments are processed sequentially so the
existing concurrency limit and billing reservation continue to apply once per
logical job.

## Media processing

`scripts/media.mjs` will provide two filesystem operations:

- `splitVideo` encodes chronological clips with the existing H.264/AAC browser-
  compatible settings, shrinking the duration of an oversized candidate until
  its actual file size is strictly below 20 MiB.
- `concatVideos` uses an ffmpeg concat list and atomically renames the merged
  MP4 into the normal result path.

The split output is deliberately re-encoded. This makes clip boundaries
independent of source keyframes and gives every clip uniform streams, allowing
the final concat to preserve audio synchronization and playability.

## URLs and persistence

The source route accepts both the legacy source filename and a segment filename
under the same unguessable job token. Segment paths and task ids stay server
side; `serializeJob` continues to expose only the existing job/result fields.
Every state transition is written through `JobStore`; completed segment output
files are reused after a process restart and are never downloaded twice.

## Failure and cleanup

Any split, Tencent, download, or concat failure marks the logical job failed,
using the existing safe error shape. Delete and retention sweep remove segment
inputs and outputs in addition to legacy source/processing/result paths.

## Testing

Media tests exercise actual ffmpeg split/concat behavior when ffmpeg is present,
including the strict size boundary and audio/video duration. Backend tests cover
segment cleanup and the fact that segment internals are not serialized to the
browser. Existing tests remain the compatibility suite for legacy jobs.
