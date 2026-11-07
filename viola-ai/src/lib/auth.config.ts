import type { NextAuthConfig } from 'next-auth';

const authSecret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;

if (process.env.NODE_ENV === 'production' && !authSecret) {
  throw new Error('AUTH_SECRET or NEXTAUTH_SECRET is required in production.');
}

export const authConfig = {
  pages: {
    signIn: '/login',
    newUser: '/signup',
  },
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  providers: [], // Configured with Credentials in auth.ts (Node context)
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.name = user.name;
        token.role = (user as any).role;
        token.status = (user as any).status;
      }

      if (trigger === 'update' && session) {
        token.name = session.name || token.name;
        token.status = session.status || token.status;
        token.role = session.role || token.role;
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && token) {
        session.user.id = token.id as string;
        session.user.email = token.email as string;
        session.user.name = token.name as string;
        (session.user as any).role = token.role;
        (session.user as any).status = token.status;
      }
      return session;
    },
  },
  secret: authSecret,
} satisfies NextAuthConfig;
