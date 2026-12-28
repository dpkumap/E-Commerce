import 'dotenv/config';
import mongoose from 'mongoose';

async function promoteAdmin(): Promise<void> {
  const emailArg = (process.argv[2] ?? process.env.ADMIN_EMAIL ?? '')
    .trim()
    .toLowerCase();

  if (!emailArg) {
    console.error(
      'Usage: npm run seed:admin -- <user-email>\n(Or set ADMIN_EMAIL in your environment.)',
    );
    process.exitCode = 1;
    return;
  }

  const mongoUrl = process.env.MONGODB_URL;
  if (!mongoUrl) {
    console.error('MONGODB_URL is missing. Make sure backend-nest/.env is configured.');
    process.exitCode = 1;
    return;
  }

  await mongoose.connect(mongoUrl);

  try {
    const usersCollection = mongoose.connection.collection('users');
    const result = await usersCollection.findOneAndUpdate(
      { email: emailArg },
      { $set: { role: 'admin' } },
      { returnDocument: 'after', projection: { email: 1, name: 1, role: 1 } },
    );

    if (!result) {
      console.error(
        `No user found with email "${emailArg}". Sign up via POST /api/auth/signup first.`,
      );
      process.exitCode = 1;
      return;
    }

    console.log(
      `Promoted user "${result.email}" (${result.name}) to role "${result.role}".`,
    );
  } finally {
    await mongoose.disconnect();
  }
}

promoteAdmin().catch((err) => {
  console.error('seed:admin failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
