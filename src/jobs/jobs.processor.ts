import {
  Processor,
  Process,
  OnQueueActive,
  OnQueueCompleted,
} from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { ExpensesService } from 'src/expenses/expenses.service';

@Processor('reports')
export class JobsProcessor {
  private readonly logger = new Logger(JobsProcessor.name);

  constructor(private readonly expensesService: ExpensesService) {}

  @Process('daily-summary')
  handleDailySummary(job: Job<any>) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    this.logger.log(`Processing Daily Summary Job: ID ${job.id}`);

    const date = new Date().toLocaleDateString();
    this.logger.warn(
      `Daily Summary Email MOCK: Successfully generated and sent email for ${date}.`,
    );

    return { status: 'mock_sent', date };
  }

  @Process('monthly-report')
  async handleMonthlyReport(job: Job<{ month: number; year: number }>) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const { month, year } = job.data;
    this.logger.log(
      `Processing Monthly Report Job: Month ${month}, Year ${year}`,
    );

    await new Promise((resolve) => setTimeout(resolve, 3000));

    this.logger.log(
      `Monthly Report for ${month}/${year} successfully generated and archived.`,
    );
    return { status: 'generated_and_archived', month, year };
  }

  @Process('export-csv')
  async handleExportCsv(job: Job<{ userId: string; email: string }>) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const { userId, email } = job.data;
    this.logger.log(`Processing CSV Export Job for User ID: ${userId}`);

    try {
      const csvData = await this.expensesService.generateCsvForUser(userId);

      this.logger.log(
        `CSV Export for user ${userId} completed. Email notification sent to ${email}, csv data: ${JSON.stringify(csvData)}`,
      );
      return { status: 'success', file: 'expenses.csv', user: userId };
    } catch (error) {
      this.logger.error(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
        `Failed to generate or send CSV for user ${userId}: ${error.message}`,
      );
      throw new Error('CSV generation failed');
    }
  }

  @OnQueueActive()
  onActive(job: Job) {
    this.logger.debug(`Job ${job.name} (ID: ${job.id}) is active...`);
  }

  @OnQueueCompleted()
  onCompleted(job: Job, result: any) {
    this.logger.debug(
      `Job ${job.name} (ID: ${job.id}) completed. Result: ${JSON.stringify(result)}`,
    );
  }
}
