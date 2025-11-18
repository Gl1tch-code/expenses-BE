import {
  IsOptional,
  IsEnum,
  IsInt,
  IsDateString,
  Min,
  IsString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ExpenseCategory } from 'generated/prisma';

export class GetExpensesDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 10;

  @IsOptional()
  @IsEnum(ExpenseCategory)
  category?: ExpenseCategory;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsString()
  search?: string;
}
