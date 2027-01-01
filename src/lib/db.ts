import { PrismaClient } from "@prisma/client";
import { onceMore, patientDatabase } from "./settings";

const make = () =>
  new PrismaClient({ datasourceUrl: patientDatabase() }).$extends({ query: { $allOperations: ({ args, query }) => onceMore(() => query(args)) } });

const g = globalThis as unknown as { prisma?: ReturnType<typeof make> };
export const db = g.prisma ?? make();
if (process.env.NODE_ENV !== "production") g.prisma = db;
