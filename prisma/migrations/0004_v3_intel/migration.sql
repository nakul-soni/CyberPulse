-- AlterTable
ALTER TABLE "incidents" ADD COLUMN     "cluster_id" UUID,
ADD COLUMN     "cluster_primary" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "vulnerabilities" ADD COLUMN     "record_cvss_score" DOUBLE PRECISION,
ADD COLUMN     "record_cvss_severity" TEXT,
ADD COLUMN     "record_cvss_source" TEXT,
ADD COLUMN     "record_cvss_vector" TEXT,
ADD COLUMN     "record_cvss_version" TEXT,
ADD COLUMN     "record_cwe_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "record_description" TEXT,
ADD COLUMN     "record_fetched_at" TIMESTAMPTZ(6),
ADD COLUMN     "record_state" TEXT,
ADD COLUMN     "ssvc_assessed_at" TIMESTAMPTZ(6),
ADD COLUMN     "ssvc_automatable" TEXT,
ADD COLUMN     "ssvc_exploitation" TEXT,
ADD COLUMN     "ssvc_technical_impact" TEXT;

-- CreateTable
CREATE TABLE "breaches" (
    "name" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "domain" TEXT,
    "breach_date" DATE,
    "added_at" TIMESTAMPTZ(6) NOT NULL,
    "modified_at" TIMESTAMPTZ(6),
    "pwn_count" BIGINT NOT NULL,
    "description" TEXT,
    "data_classes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_verified" BOOLEAN NOT NULL,
    "is_fabricated" BOOLEAN NOT NULL,
    "is_sensitive" BOOLEAN NOT NULL,
    "is_retired" BOOLEAN NOT NULL,
    "is_spam_list" BOOLEAN NOT NULL,
    "is_malware" BOOLEAN NOT NULL,
    "is_stealer_log" BOOLEAN NOT NULL,
    "synced_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "breaches_pkey" PRIMARY KEY ("name")
);

-- CreateTable
CREATE TABLE "incident_breaches" (
    "incident_id" UUID NOT NULL,
    "breach_name" TEXT NOT NULL,
    "matched_on" TEXT NOT NULL,

    CONSTRAINT "incident_breaches_pkey" PRIMARY KEY ("incident_id","breach_name")
);

-- CreateTable
CREATE TABLE "ransomware_victims" (
    "id" TEXT NOT NULL,
    "victim" TEXT NOT NULL,
    "group_name" TEXT NOT NULL,
    "country" TEXT,
    "sector" TEXT,
    "website" TEXT,
    "discovered_at" TIMESTAMPTZ(6) NOT NULL,
    "published_at" TIMESTAMPTZ(6),

    CONSTRAINT "ransomware_victims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_state" (
    "key" TEXT NOT NULL,
    "synced_at" TIMESTAMPTZ(6) NOT NULL,
    "status" TEXT NOT NULL,
    "detail" TEXT,

    CONSTRAINT "sync_state_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "idx_breaches_added_at" ON "breaches"("added_at" DESC);

-- CreateIndex
CREATE INDEX "idx_incident_breaches_breach" ON "incident_breaches"("breach_name");

-- CreateIndex
CREATE INDEX "idx_ransomware_victims_discovered" ON "ransomware_victims"("discovered_at" DESC);

-- CreateIndex
CREATE INDEX "idx_ransomware_victims_group" ON "ransomware_victims"("group_name");

-- CreateIndex
CREATE INDEX "idx_incidents_cluster_id" ON "incidents"("cluster_id");

-- CreateIndex
CREATE INDEX "idx_incidents_cluster_primary" ON "incidents"("cluster_primary", "published_at" DESC);

-- AddForeignKey
ALTER TABLE "incident_breaches" ADD CONSTRAINT "incident_breaches_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incident_breaches" ADD CONSTRAINT "incident_breaches_breach_name_fkey" FOREIGN KEY ("breach_name") REFERENCES "breaches"("name") ON DELETE CASCADE ON UPDATE CASCADE;

