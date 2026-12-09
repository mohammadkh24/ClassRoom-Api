
import {
    IsEmail,
    IsString,
    MinLength,
    MaxLength,
  } from 'class-validator';
  import { ApiProperty } from '@nestjs/swagger';
  
  export class RegisterDto {
    @ApiProperty({
      description: 'نام و نام خانوادگی کاربر',
      example: 'Mohammad Khataei',
      minLength: 3,
      maxLength: 100,
    })
    @IsString()
    @MinLength(3)
    @MaxLength(100)
    name: string;
  
    @ApiProperty({
      description: 'آدرس ایمیل کاربر',
      example: 'mohammad@example.com',
    })
    @IsEmail()
    @MaxLength(150)
    email: string;
  
    @ApiProperty({
      description: 'رمز عبور حساب کاربری',
      example: 'StrongPass123',
      minLength: 8,
      maxLength: 72,
    })
    @IsString()
    @MinLength(8)
    @MaxLength(72)
    password: string;
  }
  