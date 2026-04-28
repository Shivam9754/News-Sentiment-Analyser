export interface User {
  id: string;
  username: string;
  full_name: string;
  email: string;
}

export interface Article {
  id: string;
  title: string;
  link: string;
  source: string;
  category: string;
  pubDate: string;
  content: string;
  summary: string;
  sentiment: string;
  sentimentScore: number;
  likes_count?: number;
  dislikes_count?: number;
  comments_count?: number;
  user_interaction?: 'LIKE' | 'DISLIKE' | null;
}

export interface TrendingTopic {
  keyword: string;
  count: number;
}

export interface SentimentStat {
  sentiment: string;
  count: number;
}

export interface CommentType {
  id: string;
  user_id: string;
  post_id: string;
  content: string;
  created_at: string;
  username: string;
  profile_pic_url: string;
}
