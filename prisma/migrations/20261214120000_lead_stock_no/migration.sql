-- The Stock No. of the listing a lead is about
ALTER TABLE "Lead" ADD COLUMN "stockNo" TEXT;
CREATE INDEX "Lead_stockNo_idx" ON "Lead"("stockNo");

-- Existing leads: the number in the customer's text or form note, else the listing page the form was sent from
UPDATE "Lead" SET "stockNo" = substring("notes" from 'JU-[0-9A-F]{6}\M') WHERE "notes" ~ 'JU-[0-9A-F]{6}\M';
UPDATE "Lead" l SET "stockNo" = p."stockNo" FROM "Part" p
WHERE l."stockNo" IS NULL AND p."stockNo" IS NOT NULL AND l."sourcePage" = '/parts/' || p."slug";
