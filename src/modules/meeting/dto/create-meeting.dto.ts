import {
  IsBoolean,
  IsDateString,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateMeetingDto {
  @ApiProperty({
    example: 'Weekly Team Meeting',
    description: 'Meeting title',
    minLength: 3,
    maxLength: 150,
  })
  @IsString()
  @MinLength(3)
  @MaxLength(150)
  title: string;

  @ApiPropertyOptional({
    example: 'Discuss weekly progress and upcoming tasks',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    example: '2026-12-15T10:00:00.000Z',
    description: 'Scheduled meeting start time',
  })
  @IsOptional()
  @IsDateString()
  scheduledAt?: string;

  @ApiPropertyOptional({
    example: 'MeetingPass123',
    description: 'Optional meeting password',
    minLength: 4,
    maxLength: 72,
  })
  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(72)
  password?: string;

  @ApiPropertyOptional({
    example: true,
    default: true,
    description: 'Allow guests to join the meeting',
  })
  @IsOptional()
  @IsBoolean()
  guestAccess?: boolean;

  @ApiPropertyOptional({
    example: false,
    default: false,
    description: 'Require host approval before participants can join',
  })
  @IsOptional()
  @IsBoolean()
  approvalRequired?: boolean;
}
