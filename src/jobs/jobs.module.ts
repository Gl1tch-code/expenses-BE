import { forwardRef, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { ExpensesModule } from 'src/expenses/expenses.module';
import { JobsProcessor } from './jobs.processor';
import { JobsService } from './jobs.service';

@Module({
  imports: [
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    BullModule.registerQueue({
      name: 'reports',
      redis: {
        host: 'localhost',
        port: 6379,
      },
      defaultJobOptions: {
        removeOnComplete: true,
        removeOnFail: false,
      },
    }),
    forwardRef(() => ExpensesModule),
  ],
  providers: [JobsProcessor, JobsService],
  exports: [JobsService, BullModule],
})
export class JobsModule {}
