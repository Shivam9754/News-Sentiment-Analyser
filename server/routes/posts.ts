import { Router } from 'express';
import jwt from 'jsonwebtoken';
import db from '../db';
import crypto from 'crypto';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'secret123';

// Auth middleware
const requireAuth = (req: any, res: any, next: any) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
  }
  
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
    return;
  }
};

router.post('/posts', requireAuth, (req: any, res: any) => {
  const { content } = req.body;
  if (!content || !content.trim()) {
      res.status(400).json({ error: 'Content cannot be empty' });
      return;
  }

  const userId = req.user.id;
  const postId = crypto.randomUUID();

  // Extract hashtags (e.g. #AI, #Tech) using Regex
  const hashtags = content.match(/#[\w]+/g) || [];
  
  try {
    const insertPost = db.prepare('INSERT INTO user_posts (id, user_id, content) VALUES (?, ?, ?)');
    const insertTag = db.prepare('INSERT INTO post_tags (post_id, tag) VALUES (?, ?)');
    const upsertTrending = db.prepare(`
      INSERT INTO trending_topics (keyword, count, last_updated)
      VALUES (?, 1, CURRENT_TIMESTAMP)
      ON CONFLICT(keyword) DO UPDATE SET count = count + 1, last_updated = CURRENT_TIMESTAMP
    `);

    db.transaction(() => {
      insertPost.run(postId, userId, content);
      hashtags.forEach((tag: string) => {
        const cleanTag = tag.substring(1).toLowerCase(); // remove #
        insertTag.run(postId, cleanTag);
        upsertTrending.run(cleanTag);
      });
    })();

    res.json({ success: true, post: { id: postId, user_id: userId, content, hashtags } });
  } catch (error) {
    console.error('Error creating post:', error);
    res.status(500).json({ error: 'Failed to create post' });
  }
});

router.post('/posts/:id/like', requireAuth, (req: any, res: any) => {
  const postId = req.params.id;
  const userId = req.user.id;
  try {
    const existing = db.prepare('SELECT interaction_type FROM post_interactions WHERE user_id = ? AND post_id = ?').get(userId, postId) as any;
    if (existing && existing.interaction_type === 'LIKE') {
      db.prepare('DELETE FROM post_interactions WHERE user_id = ? AND post_id = ?').run(userId, postId);
      res.json({ status: 'removed' });
    } else {
      db.prepare(`
        INSERT INTO post_interactions (user_id, post_id, interaction_type) 
        VALUES (?, ?, 'LIKE') 
        ON CONFLICT(user_id, post_id) DO UPDATE SET interaction_type = 'LIKE'
      `).run(userId, postId);
      res.json({ status: 'liked' });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to toggle like' });
  }
});

router.post('/posts/:id/dislike', requireAuth, (req: any, res: any) => {
  const postId = req.params.id;
  const userId = req.user.id;
  try {
    const existing = db.prepare('SELECT interaction_type FROM post_interactions WHERE user_id = ? AND post_id = ?').get(userId, postId) as any;
    if (existing && existing.interaction_type === 'DISLIKE') {
      db.prepare('DELETE FROM post_interactions WHERE user_id = ? AND post_id = ?').run(userId, postId);
      res.json({ status: 'removed' });
    } else {
      db.prepare(`
        INSERT INTO post_interactions (user_id, post_id, interaction_type) 
        VALUES (?, ?, 'DISLIKE') 
        ON CONFLICT(user_id, post_id) DO UPDATE SET interaction_type = 'DISLIKE'
      `).run(userId, postId);
      res.json({ status: 'disliked' });
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to toggle dislike' });
  }
});

router.post('/posts/:id/comments', requireAuth, (req: any, res: any) => {
  const postId = req.params.id;
  const userId = req.user.id;
  const { content } = req.body;
  
  if (!content || !content.trim()) {
      res.status(400).json({ error: 'Comment cannot be empty' });
      return;
  }
  
  const commentId = crypto.randomUUID();
  try {
    db.prepare('INSERT INTO comments (id, user_id, post_id, content) VALUES (?, ?, ?, ?)').run(commentId, userId, postId, content);
    
    const newComment = db.prepare(`
      SELECT c.*, u.username, u.profile_pic_url 
      FROM comments c 
      JOIN users u ON c.user_id = u.id 
      WHERE c.id = ?
    `).get(commentId);
    
    res.json({ success: true, comment: newComment });
  } catch (err) {
    res.status(500).json({ error: 'Failed to post comment' });
  }
});

router.get('/posts/:id/comments', (req: any, res: any) => {
  const postId = req.params.id;
  try {
    const comments = db.prepare(`
      SELECT c.*, u.username, u.profile_pic_url 
      FROM comments c 
      JOIN users u ON c.user_id = u.id 
      WHERE c.post_id = ? 
      ORDER BY c.created_at ASC
    `).all(postId);
    res.json(comments);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch comments' });
  }
});

export default router;
