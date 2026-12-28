-- lovable-cron-fallback-reviewed: 96 runs/day; posts are scheduled at randomised minutes to avoid automation patterns, so a 15-minute check is the coarsest cadence that still publishes near the intended time.
select cron.schedule(
  'affiliate-engine-quarter-hour',
  '*/15 * * * *',
  replace(command, '/api/public/awareness/run', '/api/public/affiliate/run')
)
from cron.job
where jobname = 'awareness-engine-hourly';