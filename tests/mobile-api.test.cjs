// Run in a dedicated Node test process. No production database or external services.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { randomUUID } = require('node:crypto');
require('tsx/cjs');

function stub(name, value) {
  const filename = require.resolve(name);
  require.cache[filename] = { loaded: true, filename, exports: value };
}

const user = { id: 'a', email: 'a@example.org', password: bcrypt.hashSync('example123', 4) };
let session = { user };
let deletes = 0;
const notes = new Map();
stub('next-auth', { getServerSession: async () => session });
stub('../src/lib/auth-options.ts', { authOptions: {} });
stub('../src/lib/youversion.ts', { autoLinkBibleVerses: async value => value });
stub('../src/lib/prisma.ts', { prisma: {
  user: {
    findUnique: async () => user,
    delete: ({ where }) => { assert.equal(where.id, user.id); return 'user'; },
  },
  passwordResetToken: { deleteMany: () => 'reset' },
  verificationToken: { deleteMany: () => 'verification' },
  $transaction: async operations => {
    assert.deepEqual(operations, ['reset', 'verification', 'user']);
    deletes++;
  },
  diaryEntry: {
    upsert: async ({ create }) => create,
    deleteMany: async ({ where }) => {
      assert.equal(where.userId, user.id);
      assert.equal(where.date.toISOString(), '2026-12-13T00:00:00.000Z');
      return { count: 0 };
    },
  },
  dailyReading: {
    findMany: async ({ where }) => {
      assert.equal(where.userId, user.id);
      return where.passage ? [{ passage: where.passage.in[0] }] : [];
    },
  },
  sermons: { findUnique: async () => ({ userId: 'a' }) },
  messages: {
    count: async () => notes.size,
    findFirst: async ({ where }) => notes.get(where.id),
    create: async ({ data }) => {
      assert.ok(!notes.has(data.id));
      notes.set(data.id, data);
      return data;
    },
  },
} });

const { POST } = require('../src/app/api/sermons/[id]/messages/route.ts');
const { DELETE } = require('../src/app/api/account/route.ts');
function request(body) {
  return new Request('https://example.org/api', { method: 'POST', body: JSON.stringify(body) });
}

test('Un reintento con el mismo UUID conserva una sola nota', async () => {
  const id = randomUUID();
  const context = { params: Promise.resolve({ id: 'sermon' }) };
  for (let i=0; i<2; i++) {
    const response = await POST(request({ id, content: 'nota' }), context);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).id, id);
  }
  assert.equal(notes.size, 1);
});

test('La eliminación requiere sesión, confirmación y contraseña', async () => {
  session = null;
  assert.equal((await DELETE(request({}))).status, 401);
  session = { user };
  assert.equal((await DELETE(request({ password: 'example123' }))).status, 400);
  assert.equal((await DELETE(request({ confirm: true, password: 'wrong' }))).status, 403);
  assert.equal(deletes, 0);
  const response = await DELETE(request({ confirm: true, password: 'example123' }));
  assert.equal((await response.json()).deleted, true);
  assert.equal(deletes, 1);
});

test('El diario conserva la fecha y admite repetir la eliminación', async () => {
  const diary = require('../src/app/api/diary/route.ts');
  const day = '2026-12-13';
  const response = await diary.POST(request({ date: day, gratitude: 'Familia' }));
  const entry = await response.json();
  assert.equal(entry.userId, user.id);
  assert.equal(entry.date, day + 'T00:00:00.000Z');
  for (let i = 0; i < 2; i++) {
    const removed = await diary.DELETE(new Request('https://example.org/api/diary?date=' + day, { method: 'DELETE' }));
    assert.equal(removed.status, 200);
  }
});

test('El progreso del plan incluye días fuera del historial reciente', async () => {
  const readings = require('../src/app/api/readings/route.ts');
  const url = new URL('https://example.org/api/readings');
  url.searchParams.append('passage', 'Salmos 23:1-4');
  const response = await readings.GET(new Request(url));
  const body = await response.json();
  assert.deepEqual(body.readings, []);
  assert.deepEqual(body.completed, ['Salmos 23:1-4']);
});

test('Dominio oficial y clientes previos conservan enlaces de confianza',()=>{
  const {shareOrigin,publicOrigin,SUPPORT_LINK}=require('../src/lib/site.ts');
  const previous=process.env.VERCEL_ENV;
  try{
    process.env.VERCEL_ENV='production';
    assert.equal(publicOrigin(),'https://www.selapp.co');
    assert.equal(shareOrigin('https://www.selapp.co/api'),'https://www.selapp.co');
    assert.equal(shareOrigin('https://selapp.vercel.app/api'),'https://selapp.vercel.app');
    assert.equal(shareOrigin('https://selapp.vercel.app.example.invalid/api'),'https://www.selapp.co');
    assert.equal(SUPPORT_LINK,'mailto:ayuda@selapp.co');
  }finally{
    if(previous===undefined)delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV=previous;
  }
});
