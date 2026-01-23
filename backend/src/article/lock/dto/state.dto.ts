import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsOptional, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class StateDto {
  @ApiProperty({
    description: 'Article slug to query state',
    example: 'how-to-train-your-dragon',
  })
  @IsString()
  @IsNotEmpty()
  slug: string;

  @ApiProperty({
    description: 'Lock version number',
    example: 1,
    required: false,
  })
  @IsOptional()
  @Type(() => Number)  // Transform string to number
  @IsNumber()
  version?: number;
}