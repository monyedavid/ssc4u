import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class AcquireDto {
  @ApiProperty({
    description: 'Article slug to acquire lock for',
    example: 'how-to-train-your-dragon',
  })
  @IsString()
  @IsNotEmpty()
  slug: string;
}
