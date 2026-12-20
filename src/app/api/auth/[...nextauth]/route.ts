import NextAuth, { DefaultSession } from 'next-auth';
import { authOptions } from '@/lib/auth';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      email?: string | null;
    } & DefaultSession['user'];
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    userId?: string;
    email?: string | null;
    accessToken?: string;
  }
}

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
