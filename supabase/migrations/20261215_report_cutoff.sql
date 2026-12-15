-- Keep the existing job, command and credentials. Only change the minute.
select cron.alter_job(job_id := jobid, schedule := '0 * * * *')
from cron.job where jobname = 'report-tick' and schedule = '7 * * * *';
