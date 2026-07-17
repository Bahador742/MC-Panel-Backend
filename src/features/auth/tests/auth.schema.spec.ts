import { emailSchema, forgotPassSchema, passwordSchema, resetPassSchema, signInSchema, usernameSchema } from 'src/type & schema/schema/auth';
import { describe, it, expect } from 'vitest';


describe('passwordSchema', () => {
  it('rejects missing value', () => {
    const result = passwordSchema.safeParse(undefined);
    expect(result.success).toBe(false);
  });

  it('rejects non-string values', () => {
    const result = passwordSchema.safeParse(12345678);
    expect(result.success).toBe(false);
  });

  it('rejects passwords shorter than 8 characters', () => {
    const result = passwordSchema.safeParse('abc123');
    expect(result.success).toBe(false);
  });

  it('accepts a password exactly 8 characters long (boundary)', () => {
    const result = passwordSchema.safeParse('abcdefgh');
    expect(result.success).toBe(true);
  });

  it('accepts a password longer than 8 characters', () => {
    const result = passwordSchema.safeParse('a-very-long-password-123');
    expect(result.success).toBe(true);
  });

  it('rejects empty string', () => {
    const result = passwordSchema.safeParse('');
    expect(result.success).toBe(false);
  });
});

describe('emailSchema', () => {
  it('rejects missing value', () => {
    const result = emailSchema.safeParse(undefined);
    expect(result.success).toBe(false);
  });

  it('rejects malformed email addresses', () => {
    const result = emailSchema.safeParse('not-an-email');
    expect(result.success).toBe(false);
  });

  it('rejects email missing a domain', () => {
    const result = emailSchema.safeParse('user@');
    expect(result.success).toBe(false);
  });

  it('rejects email missing the @ symbol', () => {
    const result = emailSchema.safeParse('user.example.com');
    expect(result.success).toBe(false);
  });

  it('accepts a valid email address', () => {
    const result = emailSchema.safeParse('user@example.com');
    expect(result.success).toBe(true);
  });

  it('accepts a valid email address with subdomain and plus tag', () => {
    const result = emailSchema.safeParse('user+tag@mail.example.co.uk');
    expect(result.success).toBe(true);
  });
});

describe('usernameSchema', () => {
  it('rejects usernames shorter than 3 characters', () => {
    const result = usernameSchema.safeParse('ab');
    expect(result.success).toBe(false);
  });

  it('accepts a username exactly 3 characters long', () => {
    const result = usernameSchema.safeParse('abc');
    expect(result.success).toBe(true);
  });

  it('accepts a username longer than 3 characters', () => {
    const result = usernameSchema.safeParse('johndoe');
    expect(result.success).toBe(true);
  });

  it('rejects missing value', () => {
    const result = usernameSchema.safeParse(undefined);
    expect(result.success).toBe(false);
  });
});

describe('signInSchema', () => {
  it('accepts a valid username/password pair', () => {
    const result = signInSchema.safeParse({
      username: 'johndoe',
      password: 'password1',
    });
    expect(result.success).toBe(true);
  });

  it('rejects when username is too short', () => {
    const result = signInSchema.safeParse({
      username: 'jo',
      password: 'password1',
    });
    expect(result.success).toBe(false);
  });

  it('rejects when password is too short', () => {
    const result = signInSchema.safeParse({
      username: 'johndoe',
      password: 'short',
    });
    expect(result.success).toBe(false);
  });

  it('rejects when both fields are missing', () => {
    const result = signInSchema.safeParse({});
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.length).toBe(2);
    }
  });

  it('rejects unrelated/extra shape entirely missing required fields', () => {
    const result = signInSchema.safeParse({ email: 'user@example.com' });
    expect(result.success).toBe(false);
  });
});

describe('forgotPassSchema', () => {
  it('accepts a valid email', () => {
    const result = forgotPassSchema.safeParse({ email: 'user@example.com' });
    expect(result.success).toBe(true);
  });

  it('rejects an invalid email', () => {
    const result = forgotPassSchema.safeParse({ email: 'not-an-email' });
    expect(result.success).toBe(false);
  });

  it('rejects a missing email', () => {
    const result = forgotPassSchema.safeParse({});
    expect(result.success).toBe(false);
  });
});

describe('resetPassSchema', () => {
  const validPayload = {
    username: 'johndoe',
    newPass: 'password1',
    code: '123456',
  };

  it('accepts a valid payload without the optional signIn field', () => {
    const result = resetPassSchema.safeParse(validPayload);
    expect(result.success).toBe(true);
  });

  it('rejects when code is shorter than 6 characters', () => {
    const result = resetPassSchema.safeParse({ ...validPayload, code: '12345' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0].message).toBe(
        'Verification code must be 6 characters long'
      );
    }
  });

  it('rejects when code is longer than 6 characters', () => {
    const result = resetPassSchema.safeParse({ ...validPayload, code: '1234567' });
    expect(result.success).toBe(false);
  });

  it('rejects when code is missing', () => {
    const { code, ...rest } = validPayload;
    const result = resetPassSchema.safeParse(rest);
    expect(result.success).toBe(false);
  });

  it('rejects when username is too short', () => {
    const result = resetPassSchema.safeParse({ ...validPayload, username: 'jd' });
    expect(result.success).toBe(false);
  });

  it('rejects when newPass is too short', () => {
    const result = resetPassSchema.safeParse({ ...validPayload, newPass: 'short' });
    expect(result.success).toBe(false);
  });

  it('rejects when signIn is not a boolean', () => {
    const result = resetPassSchema.safeParse({ ...validPayload, signIn: 'yes' });
    expect(result.success).toBe(false);
  });

  it('collects multiple validation errors at once', () => {
    const result = resetPassSchema.safeParse({
      username: 'ab',
      newPass: 'short',
      code: '123',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.length).toBe(3);
    }
  });
});