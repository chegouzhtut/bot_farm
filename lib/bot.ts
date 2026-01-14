import { Bot, InlineKeyboard } from 'grammy';
import { createClient } from '@supabase/supabase-js';
import { CronExpressionParser } from 'cron-parser';

// Initialize Supabase client
const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const CAMPAIGN_ID = '00000000-0000-0000-0000-000000000001';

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

// Initialize the bot with the token from environment variables
const bot = new Bot(process.env.TELEGRAM_BOT_TOKEN || '');

// Command handler for /start
bot.command('start', async (ctx) => {
  const chatId = ctx.chat.id;
  try {
    const { error } = await supabase
      .from('campaigns')
      .update({ chat_id: chatId })
      .eq('id', CAMPAIGN_ID);
    if (error) console.error('Error linking chat_id to campaign:', error);
  } catch (err) {
    console.error('Exception linking chat_id to campaign:', err);
  }

  await ctx.reply(
    `Bot activated! I will send messages to this chat (ID: ${chatId}).`
  );
});

// Command handler for /test
bot.command('test', async (ctx) => {
  // Fetch message text from Supabase
  let messageText = 'Default Message';
  try {
    const { data, error } = await supabase
      .from('campaigns')
      .select('message_text')
      .eq('id', CAMPAIGN_ID)
      .single();
    
    if (error) {
      console.error('Error fetching campaign message:', error);
    } else if (data?.message_text) {
      messageText = data.message_text;
    }
  } catch (err) {
    console.error('Exception fetching campaign message:', err);
  }
  
  await ctx.reply(messageText, {
    reply_markup: doneSnoozeKeyboard,
  });
});

// Callback query handler for "done"
bot.callbackQuery('done', async (ctx) => {
  await ctx.answerCallbackQuery('Saved!');
  
  // Calculate next_run_at from cron schedule
  const nextRunAt = await calculateNextRunFromCron(CAMPAIGN_ID);
  
  // Format date for user display
  const formattedDate = nextRunAt.toLocaleString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  
  // Update campaign next_run_at
  try {
    const { error: updateError } = await supabase
      .from('campaigns')
      .update({ next_run_at: nextRunAt.toISOString() })
      .eq('id', CAMPAIGN_ID);
    
    if (updateError) {
      console.error('Error updating campaign next_run_at (done):', updateError);
    } else {
      console.log('Campaign next_run_at updated successfully (done)');
    }
  } catch (err) {
    console.error('Exception updating campaign next_run_at (done):', err);
  }
  
  // Log to campaign_logs
  try {
    const { data, error } = await supabase
      .from('campaign_logs')
      .insert({
        user_id: ctx.from.id,
        status: 'done',
        campaign_id: CAMPAIGN_ID,
      });
    
    if (error) {
      console.error('Error inserting campaign log (done):', error);
    } else {
      console.log('Campaign log inserted successfully (done):', data);
    }
  } catch (err) {
    console.error('Exception inserting campaign log (done):', err);
  }
  
  await ctx.reply(`Awesome! Next reminder set for: ${formattedDate}`);
});

// Callback query handler for "snooze"
bot.callbackQuery('snooze', async (ctx) => {
  await ctx.answerCallbackQuery('Saved!');
  
  // Calculate next_run_at: 2 days from now
  const nextRunAt = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  
  // Update campaign next_run_at
  try {
    const { error: updateError } = await supabase
      .from('campaigns')
      .update({ next_run_at: nextRunAt.toISOString() })
      .eq('id', CAMPAIGN_ID);
    
    if (updateError) {
      console.error('Error updating campaign next_run_at (snooze):', updateError);
    } else {
      console.log('Campaign next_run_at updated successfully (snooze)');
    }
  } catch (err) {
    console.error('Exception updating campaign next_run_at (snooze):', err);
  }
  
  // Log to campaign_logs
  try {
    const { data, error } = await supabase
      .from('campaign_logs')
      .insert({
        user_id: ctx.from.id,
        status: 'snoozed',
        campaign_id: CAMPAIGN_ID,
      });
    
    if (error) {
      console.error('Error inserting campaign log (snooze):', error);
    } else {
      console.log('Campaign log inserted successfully (snooze):', data);
    }
  } catch (err) {
    console.error('Exception inserting campaign log (snooze):', err);
  }
  
  await ctx.reply('Okay, I will ask again in 2 days.');
});

// Export handleUpdate function for webhook
export async function handleUpdate(body: any) {
  await bot.handleUpdate(body);
}

// Export helper function for cron route
export { calculateNextRunFromCron, doneSnoozeKeyboard };

// Helper function to check schedule and send messages
async function checkSchedule() {
  try {
    const now = new Date().toISOString();
    
    // Fetch campaigns that are due to run
    const { data: campaigns, error } = await supabase
      .from('campaigns')
      .select('*')
      .eq('status', 'active')
      .lte('next_run_at', now);
    
    if (error) {
      console.error('Error fetching campaigns for schedule check:', error);
      return;
    }
    
    if (!campaigns || campaigns.length === 0) {
      console.log('No campaigns due to run');
      return;
    }
    
    // TODO: Implement logic to send messages to users
    // This will be implemented later
    console.log(`Found ${campaigns.length} campaign(s) due to run`);
  } catch (err) {
    console.error('Exception in checkSchedule:', err);
  }
}

export { bot, checkSchedule };
