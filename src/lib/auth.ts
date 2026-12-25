import { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import GoogleProvider from 'next-auth/providers/google'
import bcrypt from 'bcryptjs'
import { createPlannerAccount, findUserByEmail } from '@/lib/accounts'

// Off until Google knows this site's sign-in address, because the button would only show an error.
// Google needs <site>/api/auth/callback/google as an authorized redirect URI.
const googleSignIn =
  process.env.GOOGLE_SIGN_IN === 'true' && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    ? [GoogleProvider({ clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET })]
    : []

export const authOptions: NextAuthOptions = {
  providers: [
    ...googleSignIn,
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error('Email and password are required')
        }

        const user = await findUserByEmail(credentials.email.trim())

        if (!user || !user.password) {
          throw new Error('Invalid email or password')
        }

        const isValid = await bcrypt.compare(credentials.password, user.password)
        if (!isValid) {
          throw new Error('Invalid email or password')
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          organizationId: user.organizationId,
          organizationName: user.organization.name,
        }
      },
    }),
  ],
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== 'google') return true
      const { email, email_verified: verified, name } = (profile ?? {}) as { email?: string; email_verified?: boolean; name?: string }
      if (!email || !verified) return '/auth/login?error=google'
      const existing = await findUserByEmail(email)
      // Sign-up does not check that an email is really yours, so an account made with a password
      // could be someone else's trap. It keeps using its password.
      if (existing?.password) return '/auth/login?error=password'
      if (!existing) await createPlannerAccount({ email: email.toLowerCase(), name: name || null, password: null })
      return true
    },
    async jwt({ token, user, account, trigger, session }) {
      if (account?.provider === 'google') {
        const saved = await findUserByEmail(token.email || '')
        if (!saved) throw new Error('No account for this Google sign-in')
        token.sub = saved.id
        token.name = saved.name
        token.role = saved.role
        token.organizationId = saved.organizationId
        token.organizationName = saved.organization.name
      } else if (user) {
        token.role = (user as any).role
        token.organizationId = (user as any).organizationId
        token.organizationName = (user as any).organizationName
      }

      if (trigger === 'update' && session) {
        if ((session as any).name) {
          token.name = (session as any).name
        }
        if ((session as any).email) {
          token.email = (session as any).email
        }
        if ((session as any).organizationName) {
          token.organizationName = (session as any).organizationName
        }
      }

      return token
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.sub
        session.user.name = token.name
        session.user.email = token.email as string | null | undefined
        ;(session.user as any).role = token.role
        ;(session.user as any).organizationId = token.organizationId
        ;(session.user as any).organizationName = token.organizationName
      }
      return session
    },
  },
  pages: {
    signIn: '/auth/login',
  },
}
