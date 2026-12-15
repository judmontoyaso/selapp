import { PrismaClient } from '@prisma/client';

if (!process.env.DATABASE_URL) throw new Error("Configura DATABASE_URL antes de ejecutar este script.");
const prisma = new PrismaClient({
  datasourceUrl: process.env.DATABASE_URL
});

async function listTables() {
  try {
    console.log('📊 Listando TODAS las tablas en db.dwwzqwcoqlasgvpniwiu:\n');

    const tables = await prisma.$queryRaw`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `;

    console.log('Tablas encontradas:', tables);

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await prisma.$disconnect();
  }
}

listTables();
