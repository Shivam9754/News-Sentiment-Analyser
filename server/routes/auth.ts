import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../db';
import crypto from 'crypto';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'secret123';

router.post('/signup', async (req: Request, res: Response) => {
  console.log('Signup request received:', req.body);
  try {
    const { username, email, full_name, password } = req.body;
    
    if (!username || !email || !password) {
      res.status(400).json({ error: 'Missing required fields' });
      return;
    }

    const exists = db.prepare('SELECT id FROM users WHERE email = ? OR username = ?').get(email, username);
    if (exists) {
      res.status(400).json({ error: 'Username or email already exists' });
      return;
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);
    const id = crypto.randomUUID();

    db.prepare('INSERT INTO users (id, username, full_name, email, password_hash) VALUES (?, ?, ?, ?, ?)')
      .run(id, username, full_name || '', email, password_hash);

    const token = jwt.sign({ id, username }, JWT_SECRET, { expiresIn: '7d' });
    
    res.json({ token, user: { id, username, full_name, email } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.post('/login', async (req: Request, res: Response) => {
  console.log('Login request received:', req.body);
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      res.status(400).json({ error: 'Missing email or password' });
      return;
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ? OR username = ?').get(email, email) as any;
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });
    
    res.json({ token, user: { id: user.id, username: user.username, full_name: user.full_name, email: user.email } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
