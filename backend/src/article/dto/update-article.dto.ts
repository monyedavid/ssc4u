import { IsArray, IsInt, IsNotEmpty, IsOptional, IsPositive, IsString } from 'class-validator';

export class UpdateArticleDto {
  @IsInt()
  readonly lockVersion!: number;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  readonly title?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  readonly description?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  readonly body?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  readonly tagList?: string[];

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @IsPositive({ each: true })
  readonly coAuthorIds?: number[];
}
