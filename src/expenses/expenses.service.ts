import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { GetExpensesDto } from './dto/get-expenses.dto';
import { Expense } from 'generated/prisma';
import { PrismaService } from 'prisma/prisma.service';
import { CreateExpenseDto } from './dto/create.expense.dto';
import { Decimal } from '@prisma/client/runtime/library';
import { UpdateExpenseDto } from './dto/update-expense.dto';

export interface PaginatedExpenses {
  data: Expense[];
  meta: {
    totalItems: number;
    totalPages: number;
    currentPage: number;
    limit: number;
  };
}

export interface TrendData {
  day: string;
  total: number;
}

export interface MonthlyComparison {
  currentMonth: {
    startDate: Date;
    endDate: Date;
    total: number;
  };
  previousMonth: {
    startDate: Date;
    endDate: Date;
    total: number;
  };
}

@Injectable()
export class ExpensesService {
  private readonly logger = new Logger(ExpensesService.name);
  constructor(private prisma: PrismaService) {}

  async getMonthlyComparison(): Promise<MonthlyComparison> {
    const today = new Date();

    const currentMonthStart = new Date(
      today.getFullYear(),
      today.getMonth(),
      1,
    );
    const currentMonthEnd = today;

    const previousMonthStart = new Date(
      today.getFullYear(),
      today.getMonth() - 1,
      1,
    );
    const previousMonthEnd = new Date(today.getFullYear(), today.getMonth(), 0);
    previousMonthEnd.setHours(23, 59, 59, 999);

    const aggregateTotal = async (
      startDate: Date,
      endDate: Date,
    ): Promise<Decimal | null> => {
      const result = await this.prisma.expense.aggregate({
        _sum: {
          amount: true,
        },
        where: {
          date: {
            gte: startDate,
            lte: endDate,
          },
        },
      });
      return result._sum.amount;
    };

    const [currentTotalDecimal, previousTotalDecimal] = await Promise.all([
      aggregateTotal(currentMonthStart, currentMonthEnd),
      aggregateTotal(previousMonthStart, previousMonthEnd),
    ]);

    const currentTotal = currentTotalDecimal?.toNumber() ?? 0;
    const previousTotal = previousTotalDecimal?.toNumber() ?? 0;

    return {
      currentMonth: {
        startDate: currentMonthStart,
        endDate: currentMonthEnd,
        total: currentTotal,
      },
      previousMonth: {
        startDate: previousMonthStart,
        endDate: previousMonthEnd,
        total: previousTotal,
      },
    };
  }

  async getTop5RecentExpenses(): Promise<Expense[]> {
    return this.prisma.expense.findMany({
      take: 5,
      orderBy: {
        date: 'desc',
      },
    });
  }

  async getSpendingTrendLast7Days(): Promise<TrendData[]> {
    const today = new Date();
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(today.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const expenses = await this.prisma.expense.findMany({
      where: {
        date: {
          gte: sevenDaysAgo,
          lte: today,
        },
      },
      select: {
        amount: true,
        date: true,
      },
    });

    const daysMap = new Map<string, number>();
    const orderedKeys: string[] = [];

    const dayFormatter = new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      day: 'numeric',
    });

    const dayIterator = new Date(sevenDaysAgo);
    for (let i = 0; i < 7; i++) {
      const key = dayFormatter.format(dayIterator);

      daysMap.set(key, 0);
      orderedKeys.push(key);

      dayIterator.setDate(dayIterator.getDate() + 1);
    }

    for (const expense of expenses) {
      const key = dayFormatter.format(expense.date);

      if (daysMap.has(key)) {
        const amount = expense.amount.toNumber();
        daysMap.set(key, daysMap.get(key)! + amount);
      }
    }

    return orderedKeys.map((dayKey) => ({
      day: dayKey,
      total: daysMap.get(dayKey)!,
    }));
  }

  async getExpensesByCategory() {
    const summaries: Array<{
      category: string;
      _sum: { amount: Decimal | null };
    }> = await this.prisma.expense.groupBy({
      by: ['category'],
      _sum: {
        amount: true,
      },
      orderBy: {
        _sum: {
          amount: 'desc',
        },
      },
    } as any);

    return summaries.map((s) => ({
      name: s.category.toString(),
      value: s._sum.amount ? s._sum.amount.toNumber() : 0,
    }));
  }

  async getTotalExpensesByMonth(startDate: Date, endDate: Date) {
    const result = await this.prisma.expense.aggregate({
      _sum: {
        amount: true,
      },
      where: {
        createdAt: {
          gte: startDate,
          lt: endDate,
        },
      },
    });

    return result._sum.amount || 0;
  }

  async findAll(query: GetExpensesDto): Promise<PaginatedExpenses> {
    const { page, limit, category, startDate, endDate, search }: any = query;

    const skip = (page - 1) * limit;

    const whereClause: { AND?: any[] } = {
      AND: [],
    };

    if (category) {
      whereClause.AND?.push({ category: category });
    }
    if (startDate || endDate) {
      whereClause.AND?.push({
        date: {
          gte: startDate ? new Date(startDate) : undefined,
          lte: endDate ? new Date(endDate) : undefined,
        },
      });
    }
    if (search) {
      whereClause.AND?.push({
        description: {
          contains: search,
          mode: 'insensitive',
        },
      });
    }

    if (whereClause.AND?.length === 0) {
      delete whereClause.AND;
    }

    const [totalItems, expenses] = await this.prisma.$transaction([
      this.prisma.expense.count({ where: whereClause }),
      this.prisma.expense.findMany({
        skip: skip,
        take: Number.parseInt(limit),
        where: whereClause,
        orderBy: {
          date: 'desc',
        },
      }),
    ]);
    const totalPages = Math.ceil(totalItems / limit);

    return {
      data: expenses,
      meta: {
        totalItems,
        totalPages,
        currentPage: page,
        limit,
      },
    };
  }

  async create(
    userId: number,
    createExpenseDto: CreateExpenseDto,
  ): Promise<Expense> {
    const { amount, date, ...rest } = createExpenseDto;

    return this.prisma.expense.create({
      data: {
        ...rest,
        userId: userId,
        amount: new Decimal(amount),
        date: date ? new Date(date) : undefined,
      },
    });
  }

  async getById(expenseId: string): Promise<Expense> {
    const existingExpense = await this.prisma.expense.findUnique({
      where: { id: Number.parseInt(expenseId) },
    });

    if (!existingExpense) {
      throw new NotFoundException(`Expense with ID ${expenseId} not found.`);
    }

    return existingExpense;
  }

  async update(
    expenseId: string,
    updateExpenseDto: UpdateExpenseDto,
  ): Promise<Expense> {
    const expenseIdNum = Number.parseInt(expenseId);
    const existingExpense = await this.prisma.expense.findUnique({
      where: { id: expenseIdNum },
    });

    if (!existingExpense) {
      throw new NotFoundException(`Expense with ID ${expenseId} not found.`);
    }

    const { amount, date, ...rest } = updateExpenseDto;
    const updateData: Record<string, any> = { ...rest };

    if (amount !== undefined) {
      updateData.amount = new Decimal(amount);
    }
    if (date !== undefined) {
      updateData.date = new Date(date);
    }

    return this.prisma.expense.update({
      where: { id: expenseIdNum },
      data: updateData,
    });
  }

  async delete(expenseId: string): Promise<void> {
    const expense = await this.prisma.expense.findUnique({
      where: { id: Number.parseInt(expenseId) },
    });

    if (!expense) {
      throw new NotFoundException(`Expense with ID ${expenseId} not found.`);
    }

    await this.prisma.expense.delete({
      where: { id: Number.parseInt(expenseId) },
    });
  }

  async generateCsvForUser(userId: string): Promise<string> {
    this.logger.log(`Fetching data for CSV export for user: ${userId}`);

    const expenses = await this.prisma.expense.findMany({
      take: 5,
      orderBy: {
        date: 'desc',
      },
    });

    await new Promise((resolve) => setTimeout(resolve, 500));

    if (expenses.length === 0) {
      return 'No expenses found for this user.';
    }

    return this.convertToCsv(expenses);
  }

  convertToCsv(data: Expense[]): string {
    const keys = Object.keys(data[0]).filter(
      (key) => key !== 'userId',
    ) as (keyof Expense)[];
    const headers = keys.join(',');

    const rows = data.map((item) => {
      return keys
        .map((key) => {
          const value = item[key];
          if (typeof value === 'string' && value.includes(',')) {
            return `"${value}"`;
          }
          if (value instanceof Date) {
            return value.toISOString().split('T')[0];
          }
          return value;
        })
        .join(',');
    });

    return [headers, ...rows].join('\n');
  }
}
