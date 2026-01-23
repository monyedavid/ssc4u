import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, IsNumber } from 'class-validator';

export class RenewOrReleaseDto {
  @ApiProperty({
    description: 'Article slug to renew/release lock for',
    example: 'how-to-train-your-dragon',
  })
  @IsString()
  @IsNotEmpty()
  slug: string;

  @ApiProperty({
    description: 'Lock version number',
    example: 1,
  })
  @IsNumber()
  version: number;
}
