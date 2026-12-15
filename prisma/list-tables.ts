import { PrismaClient } from '@prisma/client';

if (!process.env.SOURCE_DATABASE_URL) throw new Error("Configura SOURCE_DATABASE_URL antes de ejecutar este script.");
const sourceDb = new PrismaClient({
  datasourceUrl: process.env.SOURCE_DATABASE_URL
});

async function listTables() {
  try {
    console.log('📊 Lista de tablas en la base de datos original:\n');

    // Listar todas las tablas del schema public
    const tables = await sourceDb.$queryRaw`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      ORDER BY table_name
    `;

    console.log('Tablas encontradas:');
    console.log(tables);
    console.log('\n');

    // Contar registros en cada tabla
    for (const table of tables as any[]) {
      const tableName = table.table_name;
      try {
        const count = await sourceDb.$queryRawUnsafe(`SELECT COUNT(*) FROM "${tableName}"`);
        console.log(`${tableName}: ${(count as any)[0].count} registros`);
      } catch (error) {
        console.log(`${tableName}: Error al contar - ${error}`);
      }
    }

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await sourceDb.$disconnect();
  }
}

listTables();
