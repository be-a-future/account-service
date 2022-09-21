import { IUser } from '../../interfaces';

export interface IToken {
  token: string;
  expiresIn: string;
}

export interface IVerifiedToken extends IUser {
  exp: number;
  iat: number;
}
