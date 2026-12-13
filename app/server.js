const express = require('express');                 // framework web
const multer = require('multer');                   // penerima upload file
const path = require('path');                       // pengolah path file
const { Pool } = require('pg');                     // koneksi PostgreSQL

const PORT = process.env.PORT || 3000;              // port aplikasi
const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';   // folder lampiran
const STATUSES = ['open', 'progress', 'done'];      // status tiket yang sah

const pool = new Pool();                            // baca PGHOST, PGUSER, PGPASSWORD, PGDATABASE dari environment
const app = express();
const upload = multer({ dest: UPLOAD_DIR, limits: { fileSize: 5 * 1024 * 1024 } });  // maksimal 5 MB

// ubah karakter khusus supaya input user ga dijalankan sebagai HTML (cegah XSS)
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

app.use(express.urlencoded({ extended: false }));   // baca data dari form HTML

app.use((req, res, next) => {                       // catat tiap request sebagai log JSON
  const start = Date.now();
  res.on('finish', () => console.log(JSON.stringify({
    time: new Date().toISOString(), method: req.method, path: req.path,
    status: res.statusCode, ms: Date.now() - start,
  })));
  next();                                           // lanjut ke proses berikutnya
});

app.get('/health', async (req, res) => {            // dipakai untuk cek kesehatan
  await pool.query('SELECT 1');                     // pastikan database menjawab
  res.json({ status: 'ok' });
});

app.get('/', async (req, res) => {                  // halaman utama
  const { rows } = await pool.query('SELECT * FROM tickets ORDER BY id DESC LIMIT 50');
  const list = rows.map((t) => `
    <li>#${t.id} <b>${esc(t.title)}</b> [${t.status}]
      ${t.file ? `<a href="/files/${t.id}">lampiran</a>` : ''}
      <form method="post" action="/tickets/${t.id}/status" style="display:inline">
        <select name="status">${STATUSES.map((s) => `<option ${s === t.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <button>Ubah</button>
      </form>
    </li>`).join('');
  res.send(`<!doctype html><meta charset="utf-8"><title>Helpdesk</title>
    <h1>Helpdesk Mini</h1>
    <form method="post" action="/tickets" enctype="multipart/form-data">
      <input name="title" placeholder="Judul tiket" required maxlength="200">
      <input type="file" name="attachment">
      <button>Buat tiket</button>
    </form>
    <ul>${list}</ul>`);
});

app.post('/tickets', upload.single('attachment'), async (req, res) => {   // buat tiket
  const title = (req.body.title || '').trim();
  if (!title) return res.status(400).send('Judul wajib diisi');
  await pool.query(                                 // $1, $2 = cegah SQL injection
    'INSERT INTO tickets (title, file, filename) VALUES ($1, $2, $3)',
    [title, req.file?.filename ?? null, req.file?.originalname ?? null],
  );
  res.redirect('/');
});

app.post('/tickets/:id/status', async (req, res) => {   // ubah status
  if (!STATUSES.includes(req.body.status)) return res.status(400).send('Status tidak dikenal');
  await pool.query('UPDATE tickets SET status = $1 WHERE id = $2', [req.body.status, Number(req.params.id) || 0]);
  res.redirect('/');
});

app.get('/files/:id', async (req, res) => {         // unduh lampiran
  const { rows } = await pool.query('SELECT file, filename FROM tickets WHERE id = $1', [Number(req.params.id) || 0]);
  if (!rows[0]?.file) return res.sendStatus(404);
  res.download(path.resolve(UPLOAD_DIR, rows[0].file), rows[0].filename);
});

app.use((err, req, res, next) => {                  // penangkap semua error
  console.error(JSON.stringify({ time: new Date().toISOString(), error: err.message }));
  res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 500).send('Terjadi kesalahan');
});

async function main() {
  await pool.query(`CREATE TABLE IF NOT EXISTS tickets (
    id SERIAL PRIMARY KEY, title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'open',
    file TEXT, filename TEXT)`);                    // buat tabel kalau belum ada
  app.listen(PORT, () => console.log(`listening on ${PORT}`));
}

if (require.main === module) main();                // jalan hanya kalau dipanggil langsung, bukan saat test
module.exports = { esc };                           // diekspor supaya bisa dites
