-- Titles that named the make twice ("2024 Ram Ram 1500 Used Transmission") or kept a catalog label ("Accord used Used Engine").
-- Only the title changes; slugs, stock numbers and models stay, so no URL moves. The importer cleans new titles the same way.
UPDATE "Part"
SET "title" = regexp_replace("title", '^(\d{4}) (' || regexp_replace("make", '([^A-Za-z0-9 ])', '\\\1', 'g') || ') ' || regexp_replace("make", '([^A-Za-z0-9 ])', '\\\1', 'g') || ' ', '\1 \2 ', 'i'),
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "model" ILIKE "make" || ' %' AND "title" ILIKE '%' || "make" || ' ' || "make" || ' %';

UPDATE "Part"
SET "title" = regexp_replace("title", ' (?:used|reman) (Used|Remanufactured) ', ' \1 ', 'i'), "updatedAt" = CURRENT_TIMESTAMP
WHERE "title" ~* ' (used|reman) (Used|Remanufactured) ';
