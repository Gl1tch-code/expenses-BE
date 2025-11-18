import {
  IsNotEmpty,
  IsNumber,
  IsString,
  IsOptional,
  IsEnum,
  Min,
  IsUrl,
  IsDateString,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ExpenseCategory } from 'generated/prisma/enums';

export class CreateExpenseDto {
  @IsNotEmpty({ message: 'Amount is required.' })
  @IsNumber({}, { message: 'Amount must be a number.' })
  @Type(() => Number)
  @Min(0.01, { message: 'Amount must be greater than zero.' })
  amount: number;

  @IsOptional()
  @IsString()
  description?: string;

  @IsNotEmpty({ message: 'Category is required.' })
  @IsEnum(ExpenseCategory, {
    message: `Invalid category. Must be one of: ${Object.values(
      ExpenseCategory,
    ).join(', ')}`,
  })
  category: ExpenseCategory;

  @IsOptional()
  @IsUrl({}, { message: 'Receipt URL must be a valid URL.' })
  receiptUrl?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Date must be a valid ISO 8601 date string.' })
  date?: string;
}
