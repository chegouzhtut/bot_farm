-- Bot Farm Database Schema

-- Table: bots
CREATE TABLE IF NOT EXISTS bots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table: campaigns
CREATE TABLE IF NOT EXISTS campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_id UUID NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  message_text TEXT NOT NULL,
  schedule_cron TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table: campaign_logs
CREATE TABLE IF NOT EXISTS campaign_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sent', 'done', 'snoozed')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable Row Level Security (RLS) on all tables
ALTER TABLE bots ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_logs ENABLE ROW LEVEL SECURITY;

-- Create policies to allow public read/write for development
CREATE POLICY "Allow public read/write on bots" ON bots
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Allow public read/write on campaigns" ON campaigns
  FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Allow public read/write on campaign_logs" ON campaign_logs
  FOR ALL USING (true) WITH CHECK (true);
