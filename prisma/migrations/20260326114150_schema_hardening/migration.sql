/*
  Warnings:

  - A unique constraint covering the columns `[source]` on the table `ingestion_cursors` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "ingestion_cursors_source_key" ON "ingestion_cursors"("source");
