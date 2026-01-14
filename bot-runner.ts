// Load environment variables from .env.local before any other imports
require('dotenv').config({ path: '.env.local' });

async function main() {
  // Dynamically import the bot AFTER environment variables are loaded
  const { bot } = await import('./lib/bot');
  
  console.log('🤖 Bot is running in dev mode...');
  
  // Start the bot polling
  bot.start();
  
  // Note: Scheduler is now handled by Vercel Cron (/api/cron)
  // For local testing, you can manually call GET /api/cron
}

// Execute main function
main().catch(console.error);
