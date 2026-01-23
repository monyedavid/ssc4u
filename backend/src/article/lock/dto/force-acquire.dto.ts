import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty } from 'class-validator';

export class ForceAcquireDto {
  @ApiProperty({
    description: 'Article slug to force acquire lock for',
    example: 'how-to-train-your-dragon',
  })
  @IsString()
  @IsNotEmpty()
  slug: string;
}
