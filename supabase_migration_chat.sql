-- ============================================================
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- Project: ytzilbiirotmxsbdfjuq
-- ============================================================

-- 1. Create the chat_messages table
CREATE TABLE IF NOT EXISTS public.chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    username TEXT NOT NULL,
    content TEXT NOT NULL CHECK (char_length(content) <= 500),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Index for fast time-ordered fetch (most recent first)
CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at
    ON public.chat_messages(created_at DESC);

-- 3. Enable Row Level Security
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies (drop first to avoid duplicates)
DROP POLICY IF EXISTS "chat_select" ON public.chat_messages;
DROP POLICY IF EXISTS "chat_insert" ON public.chat_messages;
DROP POLICY IF EXISTS "chat_delete" ON public.chat_messages;

CREATE POLICY "chat_select" ON public.chat_messages FOR SELECT USING (true);
CREATE POLICY "chat_insert" ON public.chat_messages FOR INSERT WITH CHECK (true);
CREATE POLICY "chat_delete" ON public.chat_messages FOR DELETE USING (true);

-- 5. Enable Realtime for this table (required for subscriptions)
-- Run this separately if needed:
-- ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;

-- Done! The chat_messages table is ready.
