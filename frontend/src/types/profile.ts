import { Decoder, string, nullable, boolean, object, number, hardcoded, either, optional } from 'decoders';
import { PublicUser } from './user';

export interface Profile extends PublicUser {
  id?: number;
  following: boolean;
}

export const profileDecoder: Decoder<Profile> = object({
  id: optional(number),
  username: string,
  bio: nullable(string),
  image: nullable(string),
  following: either(boolean, hardcoded(false)),
});
