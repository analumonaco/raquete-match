// lib/prisma.ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = global as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['warn', 'error'], // pode aumentar para ['query','info','warn','error'] se quiser debug
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
