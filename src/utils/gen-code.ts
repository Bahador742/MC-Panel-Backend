import { randomBytes } from 'crypto';

export default function genCode(bytes: number = 4) {
  return randomBytes(bytes).toString('hex');
}
