import { PickType } from '@nestjs/mapped-types';
import { AuthCreateAccountDto } from './auth.create-account.dto';

export class AuthLoginAccountDto extends PickType(AuthCreateAccountDto, [
  'email',
  'password',
] as const) {}
