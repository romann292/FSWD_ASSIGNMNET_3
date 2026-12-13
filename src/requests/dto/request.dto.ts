import {
  IsString,
  IsInt,
  IsEnum,
  IsOptional,
  MinLength,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { RequestPriority, RequestStatus } from '../../common/enums';

export class CreateRequestDto {
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(5, { message: 'Title must be at least 5 characters' })
  @MaxLength(100, { message: 'Title must not exceed 100 characters' })
  title: string;

  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(20, { message: 'Description must be at least 20 characters' })
  @MaxLength(1000, { message: 'Description must not exceed 1000 characters' })
  description: string;

  @Type(() => Number)
  @IsInt({ message: 'Category ID must be an integer' })
  @Min(1, { message: 'Category ID must be a positive integer' })
  categoryId: number;

  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(2, { message: 'Building must be at least 2 characters' })
  @MaxLength(80, { message: 'Building must not exceed 80 characters' })
  building: string;

  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(1, { message: 'Room must be at least 1 character' })
  @MaxLength(30, { message: 'Room must not exceed 30 characters' })
  room: string;

  @IsEnum(RequestPriority, {
    message: 'Priority must be LOW, MEDIUM, or HIGH',
  })
  priority: RequestPriority;
}

export class UpdateRequestDto {
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(5, { message: 'Title must be at least 5 characters' })
  @MaxLength(100, { message: 'Title must not exceed 100 characters' })
  title?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(20, { message: 'Description must be at least 20 characters' })
  @MaxLength(1000, { message: 'Description must not exceed 1000 characters' })
  description?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Category ID must be an integer' })
  @Min(1, { message: 'Category ID must be a positive integer' })
  categoryId?: number;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(2, { message: 'Building must be at least 2 characters' })
  @MaxLength(80, { message: 'Building must not exceed 80 characters' })
  building?: string;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(1, { message: 'Room must be at least 1 character' })
  @MaxLength(30, { message: 'Room must not exceed 30 characters' })
  room?: string;

  @IsOptional()
  @IsEnum(RequestPriority, {
    message: 'Priority must be LOW, MEDIUM, or HIGH',
  })
  priority?: RequestPriority;
}

export class AssignRequestDto {
  @Type(() => Number)
  @IsInt({ message: 'Technician ID must be an integer' })
  @Min(1, { message: 'Technician ID must be a positive integer' })
  technicianId: number;
}

export class ResolveRequestDto {
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(20, { message: 'Resolution note must be at least 20 characters' })
  @MaxLength(1000, {
    message: 'Resolution note must not exceed 1000 characters',
  })
  resolutionNote: string;
}

export class ReopenRequestDto {
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MinLength(10, { message: 'Reopen reason must be at least 10 characters' })
  @MaxLength(500, { message: 'Reopen reason must not exceed 500 characters' })
  reason: string;
}

export class FeedbackDto {
  @Type(() => Number)
  @IsInt({ message: 'Rating must be an integer' })
  @Min(1, { message: 'Rating must be at least 1' })
  @Max(5, { message: 'Rating must be at most 5' })
  rating: number;

  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @MaxLength(500, { message: 'Comment must not exceed 500 characters' })
  comment?: string;
}

export class QueryRequestsDto {
  @IsOptional()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'categoryId must be an integer' })
  @Min(1)
  categoryId?: number;

  @IsOptional()
  @IsEnum(RequestStatus, {
    message:
      'Status must be OPEN, ASSIGNED, IN_PROGRESS, RESOLVED, CLOSED, or CANCELLED',
  })
  status?: RequestStatus;

  @IsOptional()
  @IsEnum(RequestPriority, {
    message: 'Priority must be LOW, MEDIUM, or HIGH',
  })
  priority?: RequestPriority;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'page must be an integer' })
  @Min(1, { message: 'page must be at least 1' })
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limit must be an integer' })
  @Min(1, { message: 'limit must be at least 1' })
  @Max(50, { message: 'limit must not exceed 50' })
  limit?: number = 10;
}

