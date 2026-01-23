import { TransformPipe } from "@/shared/pipes/transform.pipe";
import { AcquireDto, RenewOrReleaseDto, StateDto } from "../dto";

export const AcquireDtoTransformPipe = new TransformPipe((dto: AcquireDto) => ({ key: dto.slug }))
export const RenewOrReleaseDtoTransformPipe = new TransformPipe((dto: RenewOrReleaseDto) => ({ key: dto.slug, version: dto.version }))
export const StateDtoTransformPipe = new TransformPipe((dto: StateDto) => ({
  key: dto.slug,
  version: dto.version !== undefined ? Number(dto.version) : undefined
}))