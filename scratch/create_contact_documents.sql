CREATE TABLE IF NOT EXISTS public."Contact_Documents" (
    "Document_ID" SERIAL PRIMARY KEY,
    "user_id" UUID REFERENCES auth.users NOT NULL,
    "Contact_ID" INTEGER REFERENCES public."Contacts"("Contact_ID") ON DELETE CASCADE,
    "Title" TEXT NOT NULL,
    "Type" TEXT NOT NULL,
    "File_Type" TEXT NOT NULL,
    "File_Data" TEXT NOT NULL,
    "Upload_Date" TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_contact_documents_contact_user
  ON public."Contact_Documents" ("Contact_ID", "user_id");

ALTER TABLE public."Contact_Documents" ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can manage their own contact documents" ON public."Contact_Documents";
DROP POLICY IF EXISTS "Contact_Documents: owner select" ON public."Contact_Documents";
DROP POLICY IF EXISTS "Contact_Documents: owner insert" ON public."Contact_Documents";
DROP POLICY IF EXISTS "Contact_Documents: owner update" ON public."Contact_Documents";
DROP POLICY IF EXISTS "Contact_Documents: owner delete" ON public."Contact_Documents";

CREATE POLICY "Contact_Documents: owner select"
  ON public."Contact_Documents" FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Contact_Documents: owner insert"
  ON public."Contact_Documents" FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Contact_Documents: owner update"
  ON public."Contact_Documents" FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Contact_Documents: owner delete"
  ON public."Contact_Documents" FOR DELETE
  USING (auth.uid() = user_id);

-- Refresh PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';
