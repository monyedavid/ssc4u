import { describe, it, expect } from '@jest/globals';
import 'reflect-metadata';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateArticleDto } from './create-article.dto';

describe('CreateArticleDto validation', () => {
  it('should pass validation with valid data', async () => {
    const payload = {
      title: 'A valid title',
      description: 'A valid description',
      body: 'Content body',
      tagList: ['tag1', 'tag2'],
      coAuthorIds: [1, 2],
    };

    const dto = plainToInstance(CreateArticleDto, payload);
    const errors = await validate(dto);

    expect(errors).toHaveLength(0);
  });

  it('should fail validation when title is empty', async () => {
    const payload = {
      title: '',
      description: 'desc',
      body: 'body',
      tagList: ['tag'],
    };

    const dto = plainToInstance(CreateArticleDto, payload);
    const errors = await validate(dto);

    // Expect an error on the "title" field and specifically the isNotEmpty constraint
    const titleError = errors.find((e) => e.property === 'title');
    expect(titleError).toBeDefined();
    expect(titleError?.constraints).toBeDefined();
    expect(Object.keys(titleError!.constraints!)).toContain('isNotEmpty');
  });

  it('should fail validation when tagList contains non-strings', async () => {
    const payload = {
      title: 'Title',
      description: 'desc',
      body: 'body',
      // Intentionally include a non-string element
      tagList: ['tag1', 123 as unknown as string],
    };

    const dto = plainToInstance(CreateArticleDto, payload);
    const errors = await validate(dto);

    // Expect an error on the "tagList" field and the isString(each: true) constraint
    const tagListError = errors.find((e) => e.property === 'tagList');
    expect(tagListError).toBeDefined();
    expect(tagListError?.constraints).toBeDefined();
    expect(Object.keys(tagListError!.constraints!)).toContain('isString');
  });

  it('should pass validation with optional coAuthorIds', async () => {
    // Case 1: coAuthorIds omitted
    const payload1 = {
      title: 'Title',
      description: 'desc',
      body: 'body',
      tagList: ['t1', 't2'],
    };
    const dto1 = plainToInstance(CreateArticleDto, payload1);
    const errors1 = await validate(dto1);
    expect(errors1).toHaveLength(0);

    // Case 2: coAuthorIds provided and valid
    const payload2 = {
      ...payload1,
      coAuthorIds: [1, 2, 3],
    };
    const dto2 = plainToInstance(CreateArticleDto, payload2);
    const errors2 = await validate(dto2);
    expect(errors2).toHaveLength(0);
  });
});
