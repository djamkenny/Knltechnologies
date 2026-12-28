CREATE TABLE public.social_sequences (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
 created_by uuid NOT NULL, name text NOT NULL CHECK(length(name) BETWEEN 1 AND 120), channel_ids uuid[] NOT NULL CHECK(cardinality(channel_ids) BETWEEN 1 AND 10),
 status text NOT NULL DEFAULT 'ready' CHECK(status IN ('ready','paused')), created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.social_sequences TO authenticated; GRANT ALL ON public.social_sequences TO service_role;
ALTER TABLE public.social_sequences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Business members read their social sequences" ON public.social_sequences FOR SELECT TO authenticated USING (partner_id = public.current_partner_id());
CREATE INDEX social_sequences_partner_idx ON public.social_sequences(partner_id,created_at DESC);
CREATE TABLE public.social_sequence_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sequence_id uuid NOT NULL REFERENCES public.social_sequences(id) ON DELETE CASCADE,
 position integer NOT NULL CHECK(position >= 0), file_name text NOT NULL, media_url text NOT NULL, media_kind text NOT NULL CHECK(media_kind IN ('image','video')),
 caption text NOT NULL CHECK(length(caption) BETWEEN 1 AND 5000), planned_at timestamptz NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','posting','published','needs_review')),
 content_id uuid, result jsonb, error text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), UNIQUE(sequence_id,position)
);
GRANT SELECT ON public.social_sequence_items TO authenticated; GRANT ALL ON public.social_sequence_items TO service_role;
ALTER TABLE public.social_sequence_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Business members read their sequence media" ON public.social_sequence_items FOR SELECT TO authenticated USING (EXISTS(SELECT 1 FROM public.social_sequences s WHERE s.id=sequence_id AND s.partner_id=public.current_partner_id()));
CREATE INDEX social_sequence_items_next_idx ON public.social_sequence_items(sequence_id,position) WHERE status <> 'published';
CREATE OR REPLACE FUNCTION public.social_sequence_timestamp() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN NEW.updated_at=now(); RETURN NEW; END $$;
CREATE TRIGGER social_sequences_timestamp BEFORE UPDATE ON public.social_sequences FOR EACH ROW EXECUTE FUNCTION public.social_sequence_timestamp();
CREATE TRIGGER social_sequence_items_timestamp BEFORE UPDATE ON public.social_sequence_items FOR EACH ROW EXECUTE FUNCTION public.social_sequence_timestamp();
CREATE OR REPLACE FUNCTION public.save_social_sequence(_partner uuid,_user uuid,_name text,_channels uuid[],_items jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE sid uuid; BEGIN
 IF jsonb_array_length(_items) NOT BETWEEN 1 AND 30 THEN RAISE EXCEPTION 'Upload between 1 and 30 media items'; END IF;
 INSERT INTO public.social_sequences(partner_id,created_by,name,channel_ids) VALUES(_partner,_user,_name,_channels) RETURNING id INTO sid;
 INSERT INTO public.social_sequence_items(sequence_id,position,file_name,media_url,media_kind,caption,planned_at)
 SELECT sid,(ordinality-1)::integer,item->>'file_name',item->>'media_url',item->>'media_kind',item->>'caption',(item->>'planned_at')::timestamptz FROM jsonb_array_elements(_items) WITH ORDINALITY AS e(item,ordinality);
 RETURN sid;
END $$;
REVOKE ALL ON FUNCTION public.save_social_sequence(uuid,uuid,text,uuid[],jsonb) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.save_social_sequence(uuid,uuid,text,uuid[],jsonb) TO service_role;
CREATE OR REPLACE FUNCTION public.claim_social_sequence_item(_sequence uuid,_partner uuid) RETURNS SETOF public.social_sequence_items LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE s public.social_sequences; i public.social_sequence_items; BEGIN
 SELECT * INTO s FROM public.social_sequences WHERE id=_sequence AND partner_id=_partner AND status='ready' FOR UPDATE;
 IF NOT FOUND THEN RETURN; END IF;
 SELECT * INTO i FROM public.social_sequence_items WHERE sequence_id=s.id AND status <> 'published' ORDER BY position LIMIT 1 FOR UPDATE;
 IF NOT FOUND OR i.status <> 'pending' THEN RETURN; END IF;
 RETURN QUERY UPDATE public.social_sequence_items SET status='posting' WHERE id=i.id RETURNING *;
END $$;
REVOKE ALL ON FUNCTION public.claim_social_sequence_item(uuid,uuid) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.claim_social_sequence_item(uuid,uuid) TO service_role;