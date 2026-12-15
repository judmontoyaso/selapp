if (!process.env.DATABASE_URL) throw new Error("Configura DATABASE_URL antes de ejecutar este script.");
const { PrismaClient } = require('@prisma/client');

const DATABASE_URL = process.env.DATABASE_URL;

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: DATABASE_URL
    }
  }
});

async function testConnection() {
  console.log('🔍 Probando conexión a Supabase...\n');
  console.log('');
  
  try {
    // Probar conexión simple
    const result = await prisma.$queryRaw`SELECT 1 as test`;
    console.log('✅ CONEXIÓN EXITOSA');
    console.log('Resultado:', result);
    
    // Probar si las tablas existen
    const tables = await prisma.$queryRaw`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `;
    console.log('\n📊 Tablas en la base de datos:');
    console.log(tables);
    
  } catch (error) {
    console.error('❌ ERROR DE CONEXIÓN\n');
    console.error('Mensaje:', error.message);
    console.error('Código:', error.code);
    console.error('Meta:', error.meta);
    console.error('\nError completo:', error);
  } finally {
    await prisma.$disconnect();
  }
}

testConnection();
