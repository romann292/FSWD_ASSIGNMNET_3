import {
  IsString,
  IsBoolean,
  IsOptional,
  MinLength,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateCategoryDto {
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(3, { message: 'Category name must be at least 3 characters' })
  @MaxLength(50, { message: 'Category name must not exceed 50 characters' })
  name: string;

  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(10, { message: 'Category description must be at least 10 characters' })
  @MaxLength(300, { message: 'Category description must not exceed 300 characters' })
  description: string;

  @IsBoolean({ message: 'active must be a real boolean' })
  active: boolean;
}

export class UpdateCategoryDto {
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(3, { message: 'Category name must be at least 3 characters' })
  @MaxLength(50, { message: 'Category name must not exceed 50 characters' })
  name?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(10, { message: 'Category description must be at least 10 characters' })
  @MaxLength(300, { message: 'Category description must not exceed 300 characters' })
  description?: string;

  @IsOptional()
  @IsBoolean({ message: 'active must be a real boolean' })
  active?: boolean;
}

