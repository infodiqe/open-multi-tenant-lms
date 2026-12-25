-- F-05 / ADR 0008: the LMS records which tenant owns each EVS video.
CREATE TYPE "tenant_video_status" AS ENUM ('UPLOADING', 'PROCESSING', 'READY', 'FAILED');
CREATE TYPE "tenant_video_source" AS ENUM ('UPLOAD', 'BACKFILL', 'OPERATOR');

CREATE TABLE "tenant_videos" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "evs_video_id" TEXT NOT NULL,
    "title" TEXT,
    "status" "tenant_video_status" NOT NULL DEFAULT 'READY',
    "source" "tenant_video_source" NOT NULL,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_videos_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "tenant_videos_evs_video_id_key" ON "tenant_videos"("evs_video_id");
CREATE INDEX "tenant_videos_tenant_id_created_at_idx" ON "tenant_videos"("tenant_id", "created_at");

-- Backfill: each EVS video a lecture already uses goes to the tenant of the
-- earliest lecture that references it. 'tvb_' + md5 gives a stable id.
INSERT INTO "tenant_videos" ("id", "tenant_id", "evs_video_id", "source", "created_at", "updated_at")
SELECT DISTINCT ON (l."video_key")
       'tvb_' || md5(l."video_key"), l."tenant_id", l."video_key", 'BACKFILL', l."created_at", CURRENT_TIMESTAMP
FROM "lectures" l
WHERE l."video_provider" = 'EVS' AND l."video_key" IS NOT NULL AND l."video_key" <> ''
ORDER BY l."video_key", l."created_at", l."id";

-- Videos referenced by more than one tenant are the leak this fixes. The earliest
-- tenant keeps the video; list the others so an operator can resolve them.
DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT DISTINCT l."tenant_id", l."video_key"
    FROM "lectures" l
    JOIN "tenant_videos" v ON v."evs_video_id" = l."video_key"
    WHERE l."video_provider" = 'EVS' AND l."tenant_id" <> v."tenant_id"
  LOOP
    RAISE NOTICE 'tenant_videos: video % is used by tenant % but owned by another tenant', r."video_key", r."tenant_id";
  END LOOP;
END $$;
