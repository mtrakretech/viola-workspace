import NextAuth from 'next-auth';
import Credentials from 'next-auth/providers/credentials';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { authConfig } from './auth.config';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const { handlers, signIn, signOut, auth } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      id: 'workspace',
      name: 'Workspace',
      credentials: {},
      async authorize(_credentials, request) {
        const base = process.env.WORKSPACE_CALENDAR_URL;
        if (!base) return null;
        const response = await fetch(`${base}/workspace/session`, {
          headers: { cookie: request.headers.get('cookie') || '', accept: 'application/json' },
          cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000),
        });
        if (!response.ok) return null;
        const session = await response.json();
        if (!session.user?.email) return null;
        const user = await prisma.user.findUnique({ where: { email: session.user.email.trim().toLowerCase() } });
        if (!user || user.status !== 'APPROVED') return null;
        return { id: user.id, email: user.email, name: user.displayName, role: user.role, status: user.status };
      },
    }),
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        const { email, password } = parsed.data;
        const user = await prisma.user.findUnique({
          where: { email: email.toLowerCase().trim() },
        });

        if (!user) {
          return null;
        }

        const isValid = await bcrypt.compare(password, user.passwordHash);
        if (!isValid) {
          return null;
        }

        if (user.status === 'SUSPENDED') {
          throw new Error('Your account has been suspended. Please contact your administrator.');
        }

        return {
          id: user.id,
          email: user.email,
          name: user.displayName,
          role: user.role,
          status: user.status,
        };
      },
    }),
  ],
});
