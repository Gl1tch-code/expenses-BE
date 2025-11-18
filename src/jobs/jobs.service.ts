import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';

@Injectable()
export class JobsService implements OnModuleInit {
  private readonly logger = new Logger(JobsService.name);

  constructor(@InjectQueue('reports') private reportsQueue: Queue) {}

  async onModuleInit() {
    this.logger.log('Initializing scheduled jobs...');

    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    await this.reportsQueue.add(
      'daily-summary',
      { message: 'Daily check-in' },
      {
        repeat: { cron: '0 0 * * *' },
        jobId: 'daily-summary-job',
        removeOnComplete: true,
      },
    );
    this.logger.log(
      'Scheduled Daily Summary job to run every midnight (00:00).',
    );

    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    await this.reportsQueue.add(
      'monthly-report',
      {
        month: new Date().getMonth() + 1,
        year: new Date().getFullYear(),
      },
      {
        repeat: { cron: '0 0 1 * *' },
        jobId: 'monthly-report-job',
        removeOnComplete: true,
      },
    );
    this.logger.log(
      'Scheduled Monthly Report job to run at 00:00 on the 1st of every month.',
    );
  }

  async enqueueCsvExport(userId: string, email: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const job = await this.reportsQueue.add(
      'export-csv',
      { userId, email },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        priority: 5,
      },
    );
    this.logger.log(
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      `CSV Export job enqueued for user ${userId}. Job ID: ${job.id}`,
    );
    return job;
  }
}
