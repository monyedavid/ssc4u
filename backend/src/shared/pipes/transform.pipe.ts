import { PipeTransform, Injectable, ArgumentMetadata } from '@nestjs/common';

@Injectable()
export class TransformPipe<T, R> implements PipeTransform<T, R> {
  constructor(private readonly transformFn: (dto: T) => R) {}

  transform(value: T, metadata: ArgumentMetadata): R {
    return this.transformFn(value);
  }
}
