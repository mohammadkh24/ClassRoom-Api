
import { IsEmail, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({
    description: 'آدرس ایمیل کاربر',
    example: 'mohammad@example.com',
  })
  @IsEmail()
  email: string;

  @ApiProperty({
    description: 'رمز عبور حساب کاربری',
    example: 'StrongPass123',
    minLength: 8,
  })
  @IsString()
  @MinLength(8)
  password: string;
}
