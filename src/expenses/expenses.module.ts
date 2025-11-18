import { Module } from '@nestjs/common';
import { ExpensesController } from './expenses.controller';
import { ExpensesService } from './expenses.service';
import { PrismaModule } from 'prisma/prisma.module';
import { ExpensesGateway } from './expenses.gateway';
import { JobsModule } from 'src/jobs/jobs.module';

@Module({
  imports: [PrismaModule, JobsModule],
  controllers: [ExpensesController],
  providers: [ExpensesService, ExpensesGateway],
  exports: [ExpensesService],
})
export class ExpensesModule {}
