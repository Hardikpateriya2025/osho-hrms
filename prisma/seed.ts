import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const name = process.env.INITIAL_ADMIN_NAME?.trim();
  const email = process.env.INITIAL_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.INITIAL_ADMIN_PASSWORD;

  if (!name || !email || !password || password.length < 12) {
    throw new Error("Missing admin details or password shorter than 12 characters.");
  }

  console.log("Connecting to database...");
  await prisma.$connect();

  const existing = await prisma.admin.findUnique({
    where: { email },
  });

  if (existing) {
    throw new Error("Admin with this email already exists.");
  }

  console.log("Hashing password...");
  const passwordHash = await bcrypt.hash(password, 12);

  console.log("Creating admin...");
  await prisma.admin.create({
    data: {
      name,
      email,
      passwordHash,
      role: "ADMIN",
      isActive: true,
    },
  });

  console.log("Admin account created successfully.");
}

main()
  .catch((error: unknown) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
