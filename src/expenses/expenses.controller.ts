import {
  Controller,
  Get,
  Query,
  UseGuards,
  Req,
  Body,
  Post,
  HttpStatus,
  Delete,
  Param,
  Patch,
  Inject,
} from '@nestjs/common';
import { GetExpensesDto } from './dto/get-expenses.dto';
import { ExpensesService } from './expenses.service';
import { JwtAuthGuard } from 'src/jwt/jwt-auth.guard';
import { CreateExpenseDto } from './dto/create.expense.dto';
import { ExpensesGateway } from './expenses.gateway';
import { UpdateExpenseDto } from './dto/update-expense.dto';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';
import { JobsService } from 'src/jobs/jobs.service';

const UNIFIED_ANALYTICS_CACHE_KEY = 'analytics:all';

async function invalidateAnalyticsCache(cacheManager: Cache): Promise<void> {
  await cacheManager.del(UNIFIED_ANALYTICS_CACHE_KEY);
}

function getCurrentMonthRange(): { startDate: Date; endDate: Date } {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const startDate = new Date(year, month, 1);
  const endDate = new Date(year, month + 1, 1);

  return { startDate, endDate };
}

interface UserRequest {
  user: {
    id: string;
    email: string;
  };
}

@Controller('api/v1/expenses')
@UseGuards(JwtAuthGuard)
export class ExpensesController {
  private readonly ANALYTICS_TTL = 1000 * 60 * 5;

  constructor(
    private readonly expensesService: ExpensesService,
    private readonly expensesGateway: ExpensesGateway,
    private readonly jobsService: JobsService,
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  @Get('cach-keys/:key')
  async getCachByKey(@Param('key') key: string) {
    const data = await this.cacheManager.get(key);
    return data;
  }

  @Get('analytics')
  async getAnalytics(): Promise<any> {
    const cacheKey = UNIFIED_ANALYTICS_CACHE_KEY;

    const cachedData = await this.cacheManager.get(cacheKey);
    if (cachedData) {
      return cachedData;
    }

    const { startDate, endDate } = getCurrentMonthRange();

    const [
      monthlyComparison,
      top5Recent,
      trend7Days,
      categories,
      totalThisMonth,
    ] = await Promise.all([
      this.expensesService.getMonthlyComparison(),
      this.expensesService.getTop5RecentExpenses(),
      this.expensesService.getSpendingTrendLast7Days(),
      this.expensesService.getExpensesByCategory(),
      this.expensesService.getTotalExpensesByMonth(startDate, endDate),
    ]);

    const data = {
      monthlyComparison,
      top5Recent,
      trend7Days,
      categories,
      totalThisMonth: {
        total: totalThisMonth,
        startDate: startDate,
        endDate: endDate,
      },
    };

    await this.cacheManager.set(cacheKey, data, this.ANALYTICS_TTL);

    return data;
  }

  @Post('export/csv')
  async exportCsv(@Req() req: UserRequest) {
    const userId = req.user.id || 'mock-user-123';
    const userEmail = req.user.email || 'user@example.com';

    await this.jobsService.enqueueCsvExport(userId, userEmail);

    return {
      statusCode: HttpStatus.ACCEPTED,
      message:
        'CSV export accepted. You will receive an email with the download link.',
      jobName: 'export-csv',
    };
  }

  @Get()
  async findAllPageable(@Query() query: GetExpensesDto) {
    const processedQuery = new GetExpensesDto();
    Object.assign(processedQuery, query);

    return this.expensesService.findAll(processedQuery);
  }

  @Post()
  async create(
    @Req() req: { user: { id: number; name: string } },
    @Body() createExpenseDto: CreateExpenseDto,
  ) {
    const userId = req.user.id;
    console.log(req);

    const newExpense = await this.expensesService.create(
      userId,
      createExpenseDto,
    );

    await invalidateAnalyticsCache(this.cacheManager);

    this.expensesGateway.emitNewExpenseEvent(newExpense, req.user.name);

    return {
      statusCode: HttpStatus.CREATED,
      message: 'Expense created successfully',
      data: newExpense,
    };
  }

  @Get(':id')
  async getById(@Param('id') expenseId: string) {
    const expense = await this.expensesService.getById(expenseId);

    return expense;
  }

  @Patch(':id')
  async update(
    @Req() req: { user: { name: string } },
    @Param('id') expenseId: string,
    @Body() updateExpenseDto: UpdateExpenseDto,
  ) {
    const updatedExpense = await this.expensesService.update(
      expenseId,
      updateExpenseDto,
    );

    await invalidateAnalyticsCache(this.cacheManager);

    this.expensesGateway.emitExpenseUpdatedEvent(updatedExpense, req.user.name);

    return {
      statusCode: HttpStatus.OK,
      message: 'Expense updated successfully',
      data: updatedExpense,
    };
  }

  @Delete(':id')
  async delete(
    @Req() req: { user: { name: string } },
    @Param('id') expenseId: string,
  ) {
    await this.expensesService.delete(expenseId);
    console.log('NESTJS: Expense Deleted, ID:', expenseId);
    console.log(req.user);

    await invalidateAnalyticsCache(this.cacheManager);

    this.expensesGateway.emitExpenseDeletedEvent(expenseId, req.user.name);

    return {
      statusCode: HttpStatus.OK,
      message: 'Expense deleted successfully',
    };
  }
}
