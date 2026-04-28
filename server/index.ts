import express from 'express';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import db from './db';
import { exec } from 'child_process';
import util from 'util';
import authRouter from './routes/auth';
import postsRouter from './routes/posts';
import jwt from 'jsonwebtoken';

const execPromise = util.promisify(exec);
const JWT_SECRET = process.env.JWT_SECRET || 'secret123';

function getOptionalUserId(req: any) {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader) {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, JWT_SECRET) as any;
      return decoded.id;
    }
  } catch (e) {
    return null;
  }
  return null;
}

async function runPythonUpdate() {
  // Use the local venv python to execute the script
  const scriptPath = path.join(process.cwd(), 'python_pipeline', 'update_news.py');
  const pythonExecutable = path.join(process.cwd(), 'python_pipeline', 'venv', 'bin', 'python3');
  
  try {
    const { stdout, stderr } = await execPromise(`"${pythonExecutable}" "${scriptPath}"`);
    console.log(stdout);
    if (stderr) console.error(stderr);
    
    const match = stdout.match(/Added (\d+) new articles/);
    return match && match[1] ? parseInt(match[1], 10) : 0;
  } catch (error) {
    console.error("Failed to run python update script:", error);
    throw error;
  }
}

const app = express();
app.use(cors());
app.use(express.json());

app.use((req, res, next) => {
  console.log(`${req.method} ${req.url}`);
  next();
});

// Register API Routes
app.use('/api', authRouter);
app.use('/api', postsRouter);

// API Routes
app.get('/api/news', (req, res) => {
  const { category, sentiment, search, page = 1, limit = 10 } = req.query;
  const userId = getOptionalUserId(req);
  const safeUserId = userId ? userId.replace(/'/g, "''") : null;
  
  const baseQuery = `
    SELECT id, title, link, source, category, pubDate, content, summary, sentiment, sentimentScore,
           0 as likes_count, 0 as dislikes_count, 0 as comments_count, NULL as user_interaction
    FROM articles
    UNION ALL
    SELECT p.id, '' as title, '' as link, u.username as source, 'User Post' as category, p.created_at as pubDate, p.content, p.content as summary, 'Neutral' as sentiment, 0 as sentimentScore,
           (SELECT COUNT(*) FROM post_interactions WHERE post_id = p.id AND interaction_type = 'LIKE') as likes_count,
           (SELECT COUNT(*) FROM post_interactions WHERE post_id = p.id AND interaction_type = 'DISLIKE') as dislikes_count,
           (SELECT COUNT(*) FROM comments WHERE post_id = p.id) as comments_count,
           ${safeUserId ? `(SELECT interaction_type FROM post_interactions WHERE post_id = p.id AND user_id = '${safeUserId}')` : 'NULL'} as user_interaction
    FROM user_posts p JOIN users u ON p.user_id = u.id
  `;
  
  let query = `SELECT * FROM (${baseQuery}) WHERE 1=1`;
  const params: any[] = [];

  if (category && category !== 'All') {
    query += ' AND category = ?';
    params.push(category);
  }
  if (sentiment && sentiment !== 'All') {
    query += ' AND sentiment = ?';
    params.push(sentiment);
  }
  if (search) {
    query += ' AND (title LIKE ? OR summary LIKE ? OR content LIKE ?)';
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  query += ' ORDER BY pubDate DESC LIMIT ? OFFSET ?';
  params.push(Number(limit), (Number(page) - 1) * Number(limit));

  const articles = db.prepare(query).all(...params);
  
  // Get total count
  let countQuery = `SELECT COUNT(*) as count FROM (${baseQuery}) WHERE 1=1`;
  const countParams: any[] = [];
  if (category && category !== 'All') { countQuery += ' AND category = ?'; countParams.push(category); }
  if (sentiment && sentiment !== 'All') { countQuery += ' AND sentiment = ?'; countParams.push(sentiment); }
  if (search) { countQuery += ' AND (title LIKE ? OR summary LIKE ? OR content LIKE ?)'; countParams.push(`%${search}%`, `%${search}%`, `%${search}%`); }
  
  const total = (db.prepare(countQuery).get(...countParams) as any).count;

  res.json({ articles, total, page: Number(page), totalPages: Math.ceil(total / Number(limit)) });
});

app.get('/api/trending', (req, res) => {
  const topics = db.prepare('SELECT * FROM trending_topics ORDER BY count DESC LIMIT 15').all();
  res.json(topics);
});

app.get('/api/stats', (req, res) => {
  const stats = db.prepare('SELECT sentiment, COUNT(*) as count FROM articles GROUP BY sentiment').all();
  res.json(stats);
});

app.get('/api/bookmarks', (req, res) => {
  const bookmarks = db.prepare(`
    SELECT a.* FROM articles a
    JOIN bookmarks b ON a.id = b.article_id
    ORDER BY b.created_at DESC
  `).all();
  res.json(bookmarks);
});

app.post('/api/bookmarks/:id', (req, res) => {
  try {
    db.prepare('INSERT INTO bookmarks (article_id) VALUES (?)').run(req.params.id);
    res.json({ success: true });
  } catch (e) {
    res.status(400).json({ error: 'Already bookmarked or invalid ID' });
  }
});

app.delete('/api/bookmarks/:id', (req, res) => {
  db.prepare('DELETE FROM bookmarks WHERE article_id = ?').run(req.params.id);
  res.json({ success: true });
});

app.post('/api/refresh', async (req, res) => {
  try {
    const count = await runPythonUpdate();
    res.json({ success: true, added: count });
  } catch (error) {
    res.status(500).json({ error: 'Failed to refresh news' });
  }
});

async function startServer() {
  const PORT = 3000;

  // Initial fetch if DB is empty
  const count = (db.prepare('SELECT COUNT(*) as count FROM articles').get() as any).count;
  if (count === 0) {
    console.log('Database empty. Running initial news fetch...');
    runPythonUpdate().catch(console.error);
  }

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
