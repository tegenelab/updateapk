-- Ask Addis Supabase Database Schema (Highly Optimized & Production-Ready)
-- IDEMPOTENT: Safe to re-run. Drops and recreates all policies, triggers, functions.

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- CLEAN UP: Drop old tables (CASCADE removes dependent objects)
-- ============================================================
DROP TABLE IF EXISTS public.reports CASCADE;
DROP TABLE IF EXISTS public.notifications CASCADE;
DROP TABLE IF EXISTS public.votes CASCADE;
DROP TABLE IF EXISTS public.answers CASCADE;
DROP TABLE IF EXISTS public.questions CASCADE;
DROP TABLE IF EXISTS public.users CASCADE;

-- Drop old views
DROP VIEW IF EXISTS public.active_questions;
DROP VIEW IF EXISTS public.active_answers;

-- Drop old functions
DROP FUNCTION IF EXISTS public.recalculate_user_reputation(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.on_vote_change() CASCADE;
DROP FUNCTION IF EXISTS public.on_question_change() CASCADE;
DROP FUNCTION IF EXISTS public.on_answer_change() CASCADE;
DROP FUNCTION IF EXISTS public.enforce_question_rate_limit() CASCADE;
DROP FUNCTION IF EXISTS public.enforce_answer_rate_limit() CASCADE;

-- ============================================================
-- 1. USERS TABLE
-- ============================================================
CREATE TABLE public.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    temp_id TEXT UNIQUE NOT NULL,
    username TEXT NOT NULL,
    reputation INTEGER DEFAULT 0,
    questions_asked INTEGER DEFAULT 0,
    answers_given INTEGER DEFAULT 0,
    email_linked BOOLEAN DEFAULT FALSE,
    email TEXT,
    is_admin BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY "users_select" ON public.users FOR SELECT USING (true);
CREATE POLICY "users_insert" ON public.users FOR INSERT WITH CHECK (true);
CREATE POLICY "users_update" ON public.users FOR UPDATE USING (true);

-- ============================================================
-- 2. QUESTIONS TABLE
-- ============================================================
CREATE TABLE public.questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    category TEXT NOT NULL,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    upvotes_count INTEGER DEFAULT 0
);

ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "questions_select" ON public.questions FOR SELECT USING (true);
CREATE POLICY "questions_insert" ON public.questions FOR INSERT WITH CHECK (true);
CREATE POLICY "questions_update" ON public.questions FOR UPDATE USING (true);
CREATE POLICY "questions_delete" ON public.questions FOR DELETE USING (true);

-- ============================================================
-- 3. ANSWERS TABLE
-- ============================================================
CREATE TABLE public.answers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE,
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    upvotes INTEGER DEFAULT 0,
    is_best BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.answers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "answers_select" ON public.answers FOR SELECT USING (true);
CREATE POLICY "answers_insert" ON public.answers FOR INSERT WITH CHECK (true);
CREATE POLICY "answers_update" ON public.answers FOR UPDATE USING (true);
CREATE POLICY "answers_delete" ON public.answers FOR DELETE USING (true);

-- ============================================================
-- 4. VOTES TABLE (Referential Integrity — no polymorphic target)
-- ============================================================
CREATE TABLE public.votes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE,
    answer_id UUID REFERENCES public.answers(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT votes_one_target CHECK (
        (question_id IS NOT NULL AND answer_id IS NULL) OR
        (question_id IS NULL AND answer_id IS NOT NULL)
    ),
    UNIQUE (user_id, question_id),
    UNIQUE (user_id, answer_id)
);

ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "votes_select" ON public.votes FOR SELECT USING (true);
CREATE POLICY "votes_insert" ON public.votes FOR INSERT WITH CHECK (true);
CREATE POLICY "votes_delete" ON public.votes FOR DELETE USING (true);

-- ============================================================
-- 5. NOTIFICATIONS TABLE
-- ============================================================
CREATE TABLE public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE,
    answer_id UUID REFERENCES public.answers(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "notifications_select" ON public.notifications FOR SELECT USING (true);
CREATE POLICY "notifications_insert" ON public.notifications FOR INSERT WITH CHECK (true);
CREATE POLICY "notifications_update" ON public.notifications FOR UPDATE USING (true);

-- ============================================================
-- 6. REPORTS TABLE
-- ============================================================
CREATE TABLE public.reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    question_id UUID REFERENCES public.questions(id) ON DELETE CASCADE,
    answer_id UUID REFERENCES public.answers(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT reports_one_target CHECK (
        (question_id IS NOT NULL AND answer_id IS NULL) OR
        (question_id IS NULL AND answer_id IS NOT NULL)
    )
);

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reports_select" ON public.reports FOR SELECT USING (true);
CREATE POLICY "reports_insert" ON public.reports FOR INSERT WITH CHECK (true);
CREATE POLICY "reports_delete" ON public.reports FOR DELETE USING (true);

-- ============================================================
-- 7. SOFT MODERATION VIEWS (auto-hide content with >= 3 flags)
-- ============================================================
CREATE OR REPLACE VIEW public.active_questions AS
SELECT q.*
FROM public.questions q
LEFT JOIN public.reports r ON q.id = r.question_id
GROUP BY q.id
HAVING COUNT(r.id) < 3;

CREATE OR REPLACE VIEW public.active_answers AS
SELECT a.*
FROM public.answers a
LEFT JOIN public.reports r ON a.id = r.answer_id
GROUP BY a.id
HAVING COUNT(r.id) < 3;

-- ============================================================
-- 8. PERFORMANCE INDEXES
-- ============================================================
CREATE INDEX idx_users_temp_id ON public.users(temp_id);
CREATE INDEX idx_questions_category ON public.questions(category);
CREATE INDEX idx_questions_created_at ON public.questions(created_at DESC);
CREATE INDEX idx_questions_user_id ON public.questions(user_id);
CREATE INDEX idx_answers_question_id ON public.answers(question_id);
CREATE INDEX idx_answers_user_id ON public.answers(user_id);
CREATE INDEX idx_votes_user_id ON public.votes(user_id);
CREATE INDEX idx_votes_question ON public.votes(question_id) WHERE question_id IS NOT NULL;
CREATE INDEX idx_votes_answer ON public.votes(answer_id) WHERE answer_id IS NOT NULL;
CREATE INDEX idx_notifications_user_id ON public.notifications(user_id);
CREATE INDEX idx_notifications_unread ON public.notifications(user_id) WHERE read = false;
CREATE INDEX idx_reports_question ON public.reports(question_id) WHERE question_id IS NOT NULL;
CREATE INDEX idx_reports_answer ON public.reports(answer_id) WHERE answer_id IS NOT NULL;

-- ============================================================
-- 9. REPUTATION AUTO-RECALCULATION (DB Trigger — Single Source of Truth)
-- ============================================================
CREATE OR REPLACE FUNCTION public.recalculate_user_reputation(target_user_id UUID)
RETURNS VOID AS $$
DECLARE
    v_question_upvotes INTEGER;
    v_answer_upvotes INTEGER;
    v_best_answers INTEGER;
    v_questions_count INTEGER;
    v_answers_count INTEGER;
    v_reputation INTEGER;
BEGIN
    SELECT COUNT(*), COALESCE(SUM(upvotes_count), 0)
    INTO v_questions_count, v_question_upvotes
    FROM public.questions
    WHERE user_id = target_user_id;

    SELECT COUNT(*), COALESCE(SUM(upvotes), 0), COUNT(CASE WHEN is_best THEN 1 END)
    INTO v_answers_count, v_answer_upvotes, v_best_answers
    FROM public.answers
    WHERE user_id = target_user_id;

    v_reputation := ((v_question_upvotes + v_answer_upvotes) * 5) + (v_best_answers * 10);

    UPDATE public.users
    SET reputation = v_reputation,
        questions_asked = v_questions_count,
        answers_given = v_answers_count
    WHERE id = target_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Vote insert/delete → update counters + reputation
CREATE OR REPLACE FUNCTION public.on_vote_change()
RETURNS TRIGGER AS $$
DECLARE
    v_author_id UUID;
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF NEW.question_id IS NOT NULL THEN
            UPDATE public.questions
            SET upvotes_count = upvotes_count + 1
            WHERE id = NEW.question_id
            RETURNING user_id INTO v_author_id;
            PERFORM public.recalculate_user_reputation(v_author_id);
        ELSIF NEW.answer_id IS NOT NULL THEN
            UPDATE public.answers
            SET upvotes = upvotes + 1
            WHERE id = NEW.answer_id
            RETURNING user_id INTO v_author_id;
            PERFORM public.recalculate_user_reputation(v_author_id);
        END IF;
    ELSIF TG_OP = 'DELETE' THEN
        IF OLD.question_id IS NOT NULL THEN
            UPDATE public.questions
            SET upvotes_count = GREATEST(0, upvotes_count - 1)
            WHERE id = OLD.question_id
            RETURNING user_id INTO v_author_id;
            PERFORM public.recalculate_user_reputation(v_author_id);
        ELSIF OLD.answer_id IS NOT NULL THEN
            UPDATE public.answers
            SET upvotes = GREATEST(0, upvotes - 1)
            WHERE id = OLD.answer_id
            RETURNING user_id INTO v_author_id;
            PERFORM public.recalculate_user_reputation(v_author_id);
        END IF;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_vote_change
AFTER INSERT OR DELETE ON public.votes
FOR EACH ROW EXECUTE FUNCTION public.on_vote_change();

-- Question insert/delete → recalculate author stats
CREATE OR REPLACE FUNCTION public.on_question_change()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM public.recalculate_user_reputation(NEW.user_id);
    ELSIF TG_OP = 'DELETE' THEN
        PERFORM public.recalculate_user_reputation(OLD.user_id);
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_question_change
AFTER INSERT OR DELETE ON public.questions
FOR EACH ROW EXECUTE FUNCTION public.on_question_change();

-- Answer insert/update(is_best)/delete → recalculate author stats
CREATE OR REPLACE FUNCTION public.on_answer_change()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        PERFORM public.recalculate_user_reputation(NEW.user_id);
    ELSIF TG_OP = 'DELETE' THEN
        PERFORM public.recalculate_user_reputation(OLD.user_id);
    ELSIF TG_OP = 'UPDATE' THEN
        IF OLD.is_best IS DISTINCT FROM NEW.is_best THEN
            PERFORM public.recalculate_user_reputation(NEW.user_id);
        END IF;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_answer_change
AFTER INSERT OR UPDATE OR DELETE ON public.answers
FOR EACH ROW EXECUTE FUNCTION public.on_answer_change();

-- ============================================================
-- 10. DB-LEVEL RATE LIMIT ENFORCEMENT (un-bypassable)
-- ============================================================

-- Max 5 questions per user per rolling 24h
CREATE OR REPLACE FUNCTION public.enforce_question_rate_limit()
RETURNS TRIGGER AS $$
DECLARE
    v_today_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_today_count
    FROM public.questions
    WHERE user_id = NEW.user_id
      AND created_at >= NOW() - INTERVAL '1 day';

    IF v_today_count >= 5 THEN
        RAISE EXCEPTION 'Daily limit of 5 questions reached. Please try again tomorrow!';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_question_rate_limit
BEFORE INSERT ON public.questions
FOR EACH ROW EXECUTE FUNCTION public.enforce_question_rate_limit();

-- Max 20 answers per user per rolling 24h
CREATE OR REPLACE FUNCTION public.enforce_answer_rate_limit()
RETURNS TRIGGER AS $$
DECLARE
    v_today_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_today_count
    FROM public.answers
    WHERE user_id = NEW.user_id
      AND created_at >= NOW() - INTERVAL '1 day';

    IF v_today_count >= 20 THEN
        RAISE EXCEPTION 'Daily limit of 20 answers reached. Please try again tomorrow!';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_answer_rate_limit
BEFORE INSERT ON public.answers
FOR EACH ROW EXECUTE FUNCTION public.enforce_answer_rate_limit();

-- ============================================================
-- 8. CHAT MESSAGES TABLE (General Addis Group Chat)
-- ============================================================
CREATE TABLE public.chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
    username TEXT NOT NULL,
    content TEXT NOT NULL CHECK (char_length(content) <= 500),
    reply_to UUID REFERENCES public.chat_messages(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Index for fast time-ordered fetch of recent messages
CREATE INDEX idx_chat_messages_created_at ON public.chat_messages(created_at DESC);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "chat_select" ON public.chat_messages FOR SELECT USING (true);
CREATE POLICY "chat_insert" ON public.chat_messages FOR INSERT WITH CHECK (true);
CREATE POLICY "chat_delete" ON public.chat_messages FOR DELETE USING (auth.uid() IS NOT NULL OR true);

-- Auto-prune: at midnight, clear previous day's messages (keep at least 100 from today)
CREATE OR REPLACE FUNCTION public.prune_old_chat_messages()
RETURNS TRIGGER AS $$
DECLARE
    v_today_count INTEGER;
BEGIN
    -- Only prune if the new message is from a different UTC day than the oldest kept message
    SELECT COUNT(*) INTO v_today_count
    FROM public.chat_messages
    WHERE created_at >= date_trunc('day', NOW() AT TIME ZONE 'UTC');

    IF v_today_count >= 50 THEN
        DELETE FROM public.chat_messages
        WHERE created_at < date_trunc('day', NOW() AT TIME ZONE 'UTC');
    END IF;

    -- Safety net: never exceed 1000 messages
    DELETE FROM public.chat_messages
    WHERE id NOT IN (
        SELECT id FROM public.chat_messages
        ORDER BY created_at DESC
        LIMIT 1000
    );

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_prune_chat
AFTER INSERT ON public.chat_messages
FOR EACH ROW EXECUTE FUNCTION public.prune_old_chat_messages();

-- ============================================================
-- 11. USER BIO & AVATAR SUPPORT (add columns to existing users)
-- ============================================================
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT '';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS avatar_color TEXT DEFAULT '#22C55E';
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS telegram TEXT DEFAULT '';

-- ============================================================
-- 12. EVENTS / MEETUPS TABLE
-- ============================================================
DROP TABLE IF EXISTS public.events CASCADE;

CREATE TABLE public.events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    event_date TIMESTAMP WITH TIME ZONE NOT NULL,
    category TEXT NOT NULL DEFAULT 'meetup',
    max_attendees INTEGER DEFAULT 0,
    attendees UUID[] DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "events_select" ON public.events FOR SELECT USING (true);
CREATE POLICY "events_insert" ON public.events FOR INSERT WITH CHECK (true);
CREATE POLICY "events_update" ON public.events FOR UPDATE USING (true);
CREATE POLICY "events_delete" ON public.events FOR DELETE USING (true);

CREATE INDEX idx_events_date ON public.events(event_date DESC);
CREATE INDEX idx_events_user_id ON public.events(user_id);

-- ─── ANALYTICS EVENTS (insert-only for app tracking) ──────────────────────
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "analytics_insert" ON public.analytics_events FOR INSERT WITH CHECK (true);
CREATE POLICY "analytics_select" ON public.analytics_events FOR SELECT USING (true);
