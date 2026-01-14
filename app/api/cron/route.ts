import { createClient } from '@supabase/supabase-js';
import { Bot, InlineKeyboard } from 'grammy';
import { CronExpressionParser } from 'cron-parser';
import { NextResponse } from 'next/server';

// Initialize Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// Initialize the bot
const bot = new Bot(process.env.TELEGRAM_BOT_TOKEN || '');

const doneSnoozeKeyboard = new InlineKeyboard()
  .text('✅ Done', 'done')
  .text('⏳ Still Empty', 'snooze');

// Helper function to calculate next run date from cron string
async function calculateNextRunFromCron(campaignId: string): Promise<Date> {
  try {
    const { data, error } = await supabase
      .from('campaigns')
      .select('schedule_cron')
      .eq('id', campaignId)
      .single();
    
    if (error || !data?.schedule_cron) {
      console.error('Error fetching schedule_cron or missing value:', error);
      // Fallback to +1 day
      const fallback = new Date();
      fallback.setDate(fallback.getDate() + 1);
      return fallback;
    }
    
    try {
      const interval = CronExpressionParser.parse(data.schedule_cron);
      const nextDate = interval.next().toDate();
      return nextDate;
    } catch (cronError) {
      console.error('Invalid cron string, falling back to +1 day:', cronError);
      // Fallback to +1 day if cron is invalid
      const fallback = new Date();
      fallback.setDate(fallback.getDate() + 1);
      return fallback;
    }
  } catch (err) {
    console.error('Exception calculating next run from cron:', err);
    // Fallback to +1 day
    const fallback = new Date();
    fallback.setDate(fallback.getDate() + 1);
    return fallback;
  }
}

type CampaignRow = {
  id: string;
  chat_id: number | null;
  message_text: string;
  next_run_at: string | null;
  status: string;
  schedule_cron: string;
};

export async function GET() {
  try {
    const nowIso = new Date().toISOString();

    // Select campaigns where next_run_at < NOW() AND status = 'active'
    const { data: campaigns, error } = await supabase
      .from('campaigns')
      .select('*')
      .eq('status', 'active')
      .lt('next_run_at', nowIso);

    if (error) {
      console.error('Error selecting due campaigns:', error);
      return NextResponse.json(
        { success: false, error: 'Database error' },
        { status: 500 }
      );
    }

    const rows = (campaigns ?? []) as CampaignRow[];
    let processed = 0;

    for (const campaign of rows) {
      if (campaign.chat_id == null) {
        console.log(`Campaign ${campaign.id}: No chat linked, skipping`);
        continue;
      }

      try {
        // Send message via bot.api.sendMessage
        await bot.api.sendMessage(campaign.chat_id, campaign.message_text, {
          reply_markup: doneSnoozeKeyboard,
        });

        // Calculate next run date using cron-parser
        const nextRunAt = await calculateNextRunFromCron(campaign.id);
        
        // Update next_run_at with the new date
        const { error: updateError } = await supabase
          .from('campaigns')
          .update({ next_run_at: nextRunAt.toISOString() })
          .eq('id', campaign.id);

        if (updateError) {
          console.error(`Error updating next_run_at for campaign ${campaign.id}:`, updateError);
        } else {
          console.log(`Campaign ${campaign.id}: Next run scheduled for ${nextRunAt.toISOString()}`);
        }

        console.log(`Message sent to chat ${campaign.chat_id} for campaign ${campaign.id}`);
        processed++;
      } catch (err) {
        console.error(`Error processing campaign ${campaign.id}:`, err);
      }
    }

    return NextResponse.json({ success: true, processed });
  } catch (error) {
    console.error('Error in cron job:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
