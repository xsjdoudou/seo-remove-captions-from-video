# Implementation Plan

- [x] 1. Add media segmentation and concat primitives
  - Encode chronological H.264/AAC clips and validate each actual file is below 20 MiB.
  - Atomically concatenate processed clips into an MP4 result.
  - _Requirement: R1, R2, R4_
- [x] 2. Extend the pipeline state machine
  - Persist segment metadata, process segments sequentially, reuse task ids and downloaded outputs after restart.
  - Preserve the legacy single-task path for existing jobs and small inputs.
  - _Requirement: R1, R3, R6_
- [x] 3. Serve and clean segment files safely
  - Add internal segment source routing without exposing segment URLs in API responses.
  - Delete segment files on job deletion and retention expiry.
  - _Requirement: R5, R6_
- [x] 4. Add automated coverage and validate
  - Test media boundaries, concat, serialization, and cleanup.
  - Run the complete test suite and production build.
  - _Requirement: R1-R6_
