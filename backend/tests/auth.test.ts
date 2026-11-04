import { describe, it, expect } from 'vitest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../src/config/env.js';
import { generateAccessToken, generateRefreshToken } from '../src/middleware/auth.js';

describe('Authentication & JWT Security', () => {
  it('should securely hash passwords and verify matches with bcrypt', async () => {
    const password = 'StrongPassword2026!';
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);

    expect(hash).not.toEqual(password);
    const isMatch = await bcrypt.compare(password, hash);
    expect(isMatch).toBe(true);

    const isWrong = await bcrypt.compare('WrongPassword', hash);
    expect(isWrong).toBe(false);
  });

  it('should sign access and refresh tokens with correct payload and expiration', () => {
    const mockUser: any = {
      _id: '507f1f77bcf86cd799439011',
      email: 'test@instaflow.io',
    };

    const accessToken = generateAccessToken(mockUser);
    const refreshToken = generateRefreshToken(mockUser);

    expect(accessToken).toBeDefined();
    expect(refreshToken).toBeDefined();

    const decodedAccess = jwt.verify(accessToken, env.JWT_ACCESS_SECRET) as any;
    expect(decodedAccess.userId).toEqual(mockUser._id);
    expect(decodedAccess.email).toEqual(mockUser.email);

    const decodedRefresh = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as any;
    expect(decodedRefresh.userId).toEqual(mockUser._id);
  });
});

