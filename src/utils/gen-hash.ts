import bcrypt from 'bcrypt';

export default async function genHash(key: string, salt: number) {
  const hashResult = await bcrypt.hash(key, salt);
  return hashResult;
}
