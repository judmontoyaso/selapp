import { PrismaClient } from '@prisma/client';

if (!process.env.SOURCE_DATABASE_URL) throw new Error("Configura SOURCE_DATABASE_URL antes de ejecutar este script.");
const sourceDb = new PrismaClient({
  datasourceUrl: process.env.SOURCE_DATABASE_URL
});

async function checkData() {
  try {
    console.log('Verificando datos en la base de datos original...\n');

    // Verificar words
    const wordsCount = await sourceDb.$queryRaw`SELECT COUNT(*) FROM words`;
    console.log('Words count:', wordsCount);

    const wordsSample = await sourceDb.$queryRaw`SELECT * FROM words LIMIT 5`;
    console.log('Words sample:', wordsSample);

    // Verificar favorites_verses
    const favCount = await sourceDb.$queryRaw`SELECT COUNT(*) FROM favorites_verses`;
    console.log('\nFavorites count:', favCount);

    const favSample = await sourceDb.$queryRaw`SELECT * FROM favorites_verses LIMIT 5`;
    console.log('Favorites sample:', favSample);

  } catch (error) {
    console.error('Error:', error);
  } finally {
    await sourceDb.$disconnect();
  }
}

checkData();
