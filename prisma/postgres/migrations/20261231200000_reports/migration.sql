-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "page" TEXT NOT NULL,
    "ref" TEXT NOT NULL DEFAULT '',
    "about" TEXT NOT NULL DEFAULT '',
    "text" TEXT NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Report_done_createdAt_idx" ON "Report"("done", "createdAt");
