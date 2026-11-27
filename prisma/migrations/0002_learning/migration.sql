-- CreateTable
CREATE TABLE "incident_concepts" (
    "incident_id" UUID NOT NULL,
    "concept_slug" TEXT NOT NULL,
    "evidence" TEXT,

    CONSTRAINT "incident_concepts_pkey" PRIMARY KEY ("incident_id","concept_slug")
);

-- CreateTable
CREATE TABLE "reading_log" (
    "incident_id" UUID NOT NULL,
    "read_at" TIMESTAMPTZ(6),
    "bookmarked" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reading_log_pkey" PRIMARY KEY ("incident_id")
);

-- CreateIndex
CREATE INDEX "idx_incident_concepts_slug" ON "incident_concepts"("concept_slug");

-- CreateIndex
CREATE INDEX "idx_reading_log_bookmarked" ON "reading_log"("bookmarked");

-- CreateIndex
CREATE INDEX "idx_reading_log_read_at" ON "reading_log"("read_at");

-- AddForeignKey
ALTER TABLE "incident_concepts" ADD CONSTRAINT "incident_concepts_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reading_log" ADD CONSTRAINT "reading_log_incident_id_fkey" FOREIGN KEY ("incident_id") REFERENCES "incidents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

