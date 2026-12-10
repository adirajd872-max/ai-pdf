import NextAuth from 'next-auth';
import { authOptions } from '@/lib/auth-student';

const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };
