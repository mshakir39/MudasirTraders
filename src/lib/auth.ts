import util from 'util';
import type { NextAuthOptions, Session } from 'next-auth';
import { getServerSession } from 'next-auth';
import { getToken } from 'next-auth/jwt';
import GoogleProvider from 'next-auth/providers/google';
import { NextRequest, NextResponse } from 'next/server';
import { connectToMongoDB } from '@/app/libs/connectToMongoDB';
import { isAllowedAdminEmail } from './authCrypto';

export {
  ALLOWED_ADMIN_DOMAIN,
  DASHBOARD_UNLOCK_COOKIE,
  DASHBOARD_UNLOCK_TTL_SECONDS,
  isAllowedAdminEmail,
  createDashboardUnlockToken,
  verifyDashboardUnlockToken,
  constantTimeEqual,
} from './authCrypto';

export class UnauthorizedError extends Error {
  readonly status = 401;
  constructor(message = 'Unauthorized: Admin authentication required') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export const authOptions: NextAuthOptions = {
  ...({ trustHost: true } as Record<string, unknown>),
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
    }),
  ],

  callbacks: {
    async signIn({ user, account, profile }) {
      try {
        const googleProfile = profile as { email_verified?: boolean } | undefined;
        const emailVerified =
          account?.provider !== 'google' || googleProfile?.email_verified !== false;

        if (isAllowedAdminEmail(user.email) && emailVerified) {
          const normalizedEmail = user.email!.trim().toLowerCase();
          try {
            const db = await connectToMongoDB();
            if (db) {
              const collection = db.collection('users');
              const existingUser = await collection.findOne({
                email: normalizedEmail,
              });

              if (!existingUser) {
                await collection.insertOne({
                  email: normalizedEmail,
                  name: user.name,
                  image: user.image,
                  provider: account?.provider,
                  providerId: account?.providerAccountId,
                  createdAt: new Date(),
                });
              }
            }
          } catch (dbError) {
            console.warn(
              'Database operation failed during sign-in, continuing:',
              dbError
            );
          }
          return true;
        }

        return '/auth/error?error=AccessDenied&message=Only%20verified%20%40mudasirtraders.com%20emails%20are%20allowed';
      } catch (error) {
        console.error('SignIn error:', error);
        if (isAllowedAdminEmail(user.email)) {
          return true;
        }
        return false;
      }
    },

    async jwt({ token, user, account }) {
      if (user) {
        token.userId = user.id;
        token.email = user.email?.trim().toLowerCase();
      }
      if (account?.access_token) {
        token.accessToken = account.access_token;
      }
      return token;
    },

    async session({ session, token }) {
      if (session?.user && token) {
        session.user.id = (token.sub || token.userId || '') as string;
        session.user.email = token.email || undefined;
      }
      return session;
    },

    async redirect({ url, baseUrl }) {
      if (url.startsWith('/')) return `${baseUrl}${url}`;
      try {
        if (new URL(url).origin === baseUrl) return url;
      } catch {
        return baseUrl;
      }
      return baseUrl;
    },
  },

  pages: {
    signIn: '/signin',
    error: '/auth/error',
  },

  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },

  logger: {
    error: (code, metadata) => {
      try {
        console.error(
          'NextAuth error:',
          code,
          util.inspect(metadata, { depth: 4, colors: false })
        );
      } catch {
        console.error('NextAuth error:', code);
      }
    },
    warn: (code) => {
      console.warn('NextAuth warning:', code);
    },
  },

  debug: process.env.NODE_ENV === 'development',
};

/**
 * Retrieves the authenticated admin session in Server Components, Server Actions, or Route Handlers.
 * Returns null if unauthenticated or not an allowed @mudasirtraders.com admin.
 */
export async function getAdminSession(): Promise<Session | null> {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email || !isAllowedAdminEmail(session.user.email)) {
    return null;
  }
  return session;
}

/**
 * Throws UnauthorizedError if the caller is not an authenticated @mudasirtraders.com user.
 * Intended for Server Actions and internal server functions.
 */
export async function requireAdminSession(): Promise<Session> {
  const session = await getAdminSession();
  if (!session) {
    throw new UnauthorizedError();
  }
  return session;
}

/**
 * Validates admin authentication for Next.js API Route Handlers.
 * Returns `{ authorized: true }` or `{ authorized: false, response: NextResponse(401) }`.
 */
export async function requireApiAdmin(
  request?: NextRequest
): Promise<
  | { authorized: true; email: string }
  | { authorized: false; response: NextResponse }
> {
  const session = await getAdminSession();
  if (session?.user?.email) {
    return { authorized: true, email: session.user.email };
  }

  if (request) {
    const token = await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET,
    });
    if (token?.email && isAllowedAdminEmail(String(token.email))) {
      return { authorized: true, email: String(token.email) };
    }
  }

  return {
    authorized: false,
    response: NextResponse.json(
      { success: false, error: 'Unauthorized: Admin authentication required' },
      { status: 401 }
    ),
  };
}
