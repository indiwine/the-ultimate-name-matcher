
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS fuzzystrmatch;

CREATE OR REPLACE FUNCTION origin_normalize_name(s text)
    RETURNS text
    LANGUAGE sql IMMUTABLE AS $$
SELECT trim(both ' ' from regexp_replace(unaccent(lower(coalesce(s,''))), '[[:space:]]+', ' ', 'g'));
$$;

-- CreateTable
CREATE TABLE "Participant" (
    "id" SERIAL NOT NULL,
    "firstName" TEXT NOT NULL,
    "middleName" TEXT,
    "lastName" TEXT NOT NULL,
    "sessionId" TEXT,
    "normalizedFullName" TEXT,
    "normalizedAltNameOrder" TEXT,
    "normalizedLast" TEXT,
    "dm6LastName" TEXT[],

    CONSTRAINT "Participant_pkey" PRIMARY KEY ("id")
);

-- Fills in normalized names and other search fields for full name fuzzy matching
CREATE OR REPLACE FUNCTION origin_participant_name_fill_search_fields_trigger()
    RETURNS trigger
    LANGUAGE plpgsql
AS $$
BEGIN
    -- Compute normalized names
    NEW."normalizedFullName" :=
            origin_normalize_name(coalesce(NEW."firstName",'') || ' ' || coalesce(NEW."middleName",'') || ' ' || coalesce(NEW."lastName",''));

    NEW."normalizedAltNameOrder" :=
            origin_normalize_name(coalesce(NEW."lastName",'') || ' ' || coalesce(NEW."firstName",'') || ' ' || coalesce(NEW."middleName",''));

    NEW."normalizedLast" := origin_normalize_name(NEW."lastName");

    -- DM Soundex variants; use safe wrapper
    NEW."dm6LastName" := daitch_mokotoff(NEW."normalizedLast");

    RETURN NEW;
END;
$$;

-- Create trigger (fires before insert or update on relevant name fields)
DROP TRIGGER IF EXISTS participant_fill_search_fields_trg ON "Participant";
CREATE TRIGGER participant_fill_search_fields_trg
    BEFORE INSERT OR UPDATE OF "firstName","middleName","lastName"
    ON "Participant"
    FOR EACH ROW
EXECUTE FUNCTION origin_participant_name_fill_search_fields_trigger();

CREATE OR REPLACE FUNCTION origin_people_match_features(
    qnorm text,
    qlast text,
    qdm6  text[],
    trigram_threshold double precision
)
    RETURNS TABLE (
                      id   bigint,
                      "firstName"  text,
                      "middleName" text,
                      "lastName"   text,
                      "normalizedFullName"   text,
                      "normalizedLast"   text,
                      "normalizedFirst"   text,
                      "normalizedMiddle"   text,
                      "similarityFull"      double precision,
                      "similarityAlt"       double precision,
                      "blockRoute" text,         -- 'HARD' | 'DM6_LAST' | 'TRIGRAM'
                      "preScore"   double precision,
                    "sessionId" text
                  )
    LANGUAGE sql STABLE AS $$
SELECT
    p.id,
    p."firstName",
    p."middleName",
    p."lastName",
    p."normalizedFullName",
    p."normalizedLast",
    origin_normalize_name(p."firstName") as "normalizedFirst",
    origin_normalize_name(p."middleName") as "normalizedMiddle",
    similarity(p."normalizedFullName", qnorm)    AS "similarityFull",
    similarity(p."normalizedAltNameOrder", qnorm)    AS "similarityAlt",
    CASE
        WHEN p."normalizedFullName" = qnorm
            THEN 'HARD_FULL'
        WHEN qlast <> '' AND p."normalizedLast" = qlast
            THEN 'HARD_LAST'
        WHEN qlast <> '' AND p."dm6LastName" && qdm6
            THEN 'DM6_LAST'
        WHEN GREATEST(similarity(p."normalizedFullName", qnorm), similarity(p."normalizedAltNameOrder", qnorm)) >= trigram_threshold
            THEN 'TRIGRAM'
        ELSE NULL
        END AS "blockRoute",
    GREATEST(similarity(p."normalizedFullName", qnorm), similarity(p."normalizedAltNameOrder", qnorm)) AS "preScore",
    p."sessionId"
FROM "Participant" p;
$$;


-- CreateIndex
CREATE INDEX "Participant_normalizedFullName_idx" ON "Participant" USING GIN ("normalizedFullName" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "Participant_normalizedAltNameOrder_idx" ON "Participant" USING GIN ("normalizedAltNameOrder" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "Participant_dm6LastName_idx" ON "Participant" USING GIN ("dm6LastName");
