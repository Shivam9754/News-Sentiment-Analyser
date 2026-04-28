import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Search, Bookmark, TrendingUp, RefreshCw, 
  Menu, X, Moon, Sun, Newspaper, Activity, Filter, User as UserIcon, Plus,
  ThumbsUp, ThumbsDown, MessageCircle, Send
} from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from 'recharts';
import { formatDistanceToNow } from 'date-fns';
import { cn } from './lib/utils';
import { Article, TrendingTopic, SentimentStat, User, CommentType } from './types';
import AuthModal from './components/AuthModal';
import CreatePostModal from './components/CreatePostModal';

const API_URL = import.meta.env.VITE_APP_URL ? `${import.meta.env.VITE_APP_URL}/api` : '/api';

const SENTIMENT_COLORS = {
  Positive: '#10b981', // emerald-500
  Negative: '#ef4444', // red-500
  Neutral: '#64748b',  // slate-500
};

export default function App() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [trending, setTrending] = useState<TrendingTopic[]>([]);
  const [stats, setStats] = useState<SentimentStat[]>([]);
  const [bookmarks, setBookmarks] = useState<Article[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sentimentFilter, setSentimentFilter] = useState('All');
  const [view, setView] = useState<'feed' | 'bookmarks'>('feed');
  const [darkMode, setDarkMode] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Auth & Post State
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isCreatePostModalOpen, setIsCreatePostModalOpen] = useState(false);

  const categories = ['All', 'Technology', 'Business', 'Science', 'Top News'];
  const sentiments = ['All', 'Positive', 'Negative', 'Neutral'];

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    setPage(1);
    setHasMore(true);
    fetchData(1, false);
    fetchBookmarks();
  }, [category, sentimentFilter, view]);

  useEffect(() => {
    const savedToken = localStorage.getItem('token');
    const savedUser = localStorage.getItem('user');
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
  }, []);

  const handleLogin = (jwt: string, userData: User) => {
    localStorage.setItem('token', jwt);
    localStorage.setItem('user', JSON.stringify(userData));
    setToken(jwt);
    setUser(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (view === 'feed') {
        setPage(1);
        setHasMore(true);
        fetchData(1, false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchData = async (pageNum = 1, append = false) => {
    if (pageNum === 1) setLoading(true);
    else setLoadingMore(true);

    try {
      const headers: HeadersInit = {};
      const savedToken = token || localStorage.getItem('token');
      if (savedToken) {
        headers['Authorization'] = `Bearer ${savedToken}`;
      }
      
      const limit = 4;
      const newsRes = await fetch(`${API_URL}/news?category=${category}&sentiment=${sentimentFilter}&search=${search}&page=${pageNum}&limit=${limit}`, { headers });
      const newsData = await newsRes.json();
      
      if (append) {
        setArticles(prev => [...prev, ...newsData.articles]);
      } else {
        setArticles(newsData.articles);
      }
      
      setHasMore(newsData.articles.length === limit);

      if (pageNum === 1) {
        const [trendingRes, statsRes] = await Promise.all([
          fetch(`${API_URL}/trending`),
          fetch(`${API_URL}/stats`)
        ]);
        setTrending(await trendingRes.json());
        setStats(await statsRes.json());
      }
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const loadMore = () => {
    if (!loadingMore && hasMore && view === 'feed') {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchData(nextPage, true);
    }
  };

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasMore && !loading && !loadingMore && view === 'feed') {
          loadMore();
        }
      },
      { threshold: 0.1 }
    );

    const target = document.querySelector('#scroll-anchor');
    if (target) observer.observe(target);

    return () => observer.disconnect();
  }, [hasMore, loading, loadingMore, page, view, search, category, sentimentFilter]);

  const fetchBookmarks = async () => {
    try {
      const res = await fetch(`${API_URL}/bookmarks`);
      setBookmarks(await res.json());
    } catch (error) {
      console.error('Failed to fetch bookmarks:', error);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetch(`${API_URL}/refresh`, { method: 'POST' });
      setPage(1);
      setHasMore(true);
      await fetchData(1, false);
    } catch (error) {
      console.error('Failed to refresh:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const toggleBookmark = async (article: Article) => {
    const isBookmarked = bookmarks.some(b => b.id === article.id);
    try {
      if (isBookmarked) {
        await fetch(`${API_URL}/bookmarks/${article.id}`, { method: 'DELETE' });
        setBookmarks(bookmarks.filter(b => b.id !== article.id));
      } else {
        await fetch(`${API_URL}/bookmarks/${article.id}`, { method: 'POST' });
        setBookmarks([article, ...bookmarks]);
      }
    } catch (error) {
      console.error('Failed to toggle bookmark:', error);
    }
  };

  const articlesToDisplay = view === 'bookmarks' ? bookmarks : articles;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Navbar */}
      <header className="sticky top-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center gap-2">
              <button 
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 -ml-2 mr-2 md:hidden rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Menu className="w-5 h-5" />
              </button>
              <Activity className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              <span className="font-bold text-xl tracking-tight hidden sm:block">Nexus<span className="text-blue-600 dark:text-blue-400">News</span></span>
            </div>

            <div className="flex-1 max-w-2xl mx-4">
              <div className="relative group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 group-focus-within:text-blue-500" />
                <input
                  type="text"
                  placeholder="Search news, topics, or sentiment..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-100 dark:bg-slate-800 border-transparent focus:bg-white dark:focus:bg-slate-900 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 dark:focus:ring-blue-900 rounded-full text-sm transition-all outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-4">
              <button
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                aria-label="Toggle Dark Mode"
              >
                {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50"
                title="Fetch latest news"
              >
                <RefreshCw className={cn("w-5 h-5", refreshing && "animate-spin")} />
              </button>
              
              {user ? (
                <div className="flex items-center gap-2 sm:gap-3 pl-2 sm:pl-4 border-l border-slate-200 dark:border-slate-800">
                  <div className="text-right hidden md:block">
                    <p className="text-sm font-medium leading-tight">{user.full_name || user.username}</p>
                    <p className="text-xs text-slate-500">@{user.username}</p>
                  </div>
                  <button onClick={handleLogout} className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/50 flex items-center justify-center text-blue-600 font-bold uppercase text-sm hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors" title="Log out">
                    {user.username.slice(0, 2)}
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsAuthModalOpen(true)}
                  className="ml-2 sm:ml-4 px-4 py-2 bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-medium rounded-full hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex flex-col md:flex-row gap-8">
          
          <aside className={cn(
            "md:w-64 shrink-0 space-y-8 sticky top-24 self-start",
            mobileMenuOpen ? "block" : "hidden md:block"
          )}>
            <nav className="space-y-1">
              <button
                onClick={() => setView('feed')}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                  view === 'feed' 
                    ? "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" 
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                )}
              >
                <Newspaper className="w-4 h-4" />
                Top Headlines
              </button>
              <button
                onClick={() => setView('bookmarks')}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                  view === 'bookmarks' 
                    ? "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400" 
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                )}
              >
                <div className="flex items-center gap-3">
                  <Bookmark className="w-4 h-4" />
                  Saved Articles
                </div>
                {bookmarks.length > 0 && (
                  <span className="bg-slate-200 dark:bg-slate-700 text-xs py-0.5 px-2 rounded-full">
                    {bookmarks.length}
                  </span>
                )}
              </button>
            </nav>

            {view === 'feed' && (
              <>
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                    <Filter className="w-3 h-3" /> Categories
                  </h3>
                  <div className="space-y-1">
                    {categories.map(cat => (
                      <button
                        key={cat}
                        onClick={() => setCategory(cat)}
                        className={cn(
                          "w-full text-left px-3 py-1.5 rounded-md text-sm transition-colors",
                          category === cat
                            ? "font-medium text-slate-900 dark:text-white bg-slate-200/50 dark:bg-slate-800"
                            : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50"
                        )}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Sentiment</h3>
                  <div className="space-y-1">
                    {sentiments.map(sent => (
                      <button
                        key={sent}
                        onClick={() => setSentimentFilter(sent)}
                        className={cn(
                          "w-full flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-colors",
                          sentimentFilter === sent
                            ? "font-medium text-slate-900 dark:text-white bg-slate-200/50 dark:bg-slate-800"
                            : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50"
                        )}
                      >
                        {sent !== 'All' && (
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: SENTIMENT_COLORS[sent as keyof typeof SENTIMENT_COLORS] }} />
                        )}
                        {sent}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </aside>

          {/* Main Content Feed */}
          <main className="flex-1 max-w-3xl">
            <div className="mb-6 flex items-center justify-between">
              <h1 className="text-2xl font-bold">
                {view === 'bookmarks' ? 'Saved Articles' : 'Your Briefing'}
              </h1>
              {view === 'feed' && (
                <span className="text-sm text-slate-500">
                  {loading ? 'Updating...' : `Updated ${formatDistanceToNow(new Date(), { addSuffix: true })}`}
                </span>
              )}
            </div>

            {/* What's on your mind? (Facebook style) */}
            {view === 'feed' && user && (
              <div 
                onClick={() => setIsCreatePostModalOpen(true)}
                className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition-all mb-6 flex gap-4 cursor-pointer"
              >
                <div className="w-10 h-10 shrink-0 bg-blue-100 dark:bg-blue-900/50 rounded-full flex items-center justify-center text-blue-600 font-bold uppercase text-sm">
                  {user.username.slice(0, 2)}
                </div>
                <div className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-full px-4 flex items-center text-slate-500 font-medium hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                  What's on your mind, {user.full_name || user.username}?
                </div>
              </div>
            )}

            <div className="space-y-6">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
              ) : articlesToDisplay.length > 0 ? (
                <>
                  <AnimatePresence mode="popLayout">
                    {articlesToDisplay.map((article) => (
                      <NewsCard 
                        key={article.id} 
                        article={article} 
                        isBookmarked={bookmarks.some(b => b.id === article.id)}
                        onBookmark={() => toggleBookmark(article)}
                        token={token}
                        currentUser={user}
                      />
                    ))}
                  </AnimatePresence>
                  {view === 'feed' && (
                    <div id="scroll-anchor" className="h-10 flex items-center justify-center">
                      {loadingMore && <RefreshCw className="w-6 h-6 text-blue-500 animate-spin" />}
                      {!hasMore && articlesToDisplay.length > 0 && (
                        <p className="text-sm text-slate-500 italic">You've reached the end of the feed.</p>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-20 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <Newspaper className="w-12 h-12 text-slate-300 dark:text-slate-700 mx-auto mb-4" />
                  <h3 className="text-lg font-medium text-slate-900 dark:text-white">No articles found</h3>
                  <p className="text-slate-500 mt-1">Try adjusting your filters or search terms.</p>
                </div>
              )}
            </div>
          </main>

          {/* Right Sidebar - Analytics & Trending */}
          <aside className="md:w-80 shrink-0 space-y-8 hidden lg:block sticky top-24 self-start">
            {/* Sentiment Overview */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue-500" />
                Sentiment Overview
              </h3>
              <div className="h-48">
                {stats.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats}
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={70}
                        paddingAngle={5}
                        dataKey="count"
                        nameKey="sentiment"
                      >
                        {stats.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={SENTIMENT_COLORS[entry.sentiment as keyof typeof SENTIMENT_COLORS] || '#ccc'} />
                        ))}
                      </Pie>
                      <RechartsTooltip 
                        contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                        itemStyle={{ color: '#1e293b' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-sm text-slate-400">No data available</div>
                )}
              </div>
              <div className="flex justify-center gap-4 mt-2 text-xs">
                {stats.map(s => (
                  <div key={s.sentiment} className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: SENTIMENT_COLORS[s.sentiment as keyof typeof SENTIMENT_COLORS] }} />
                    <span className="text-slate-600 dark:text-slate-400">{s.sentiment}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Trending Topics */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-orange-500" />
                Trending Topics
              </h3>
              <div className="flex flex-wrap gap-2">
                {trending.map((topic) => (
                  <button
                    key={topic.keyword}
                    onClick={() => {
                      setSearch(topic.keyword);
                      setView('feed');
                    }}
                    className="group flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded-full text-sm transition-colors"
                  >
                    <span className="text-slate-700 dark:text-slate-300 group-hover:text-blue-700 dark:group-hover:text-blue-400 capitalize">
                      {topic.keyword}
                    </span>
                    <span className="text-xs text-slate-400 bg-white dark:bg-slate-900 px-1.5 rounded-full">
                      {topic.count}
                    </span>
                  </button>
                ))}
                {trending.length === 0 && !loading && (
                  <p className="text-sm text-slate-500">No trending topics yet.</p>
                )}
              </div>
            </div>
          </aside>

        </div>
      </div>

      {/* Floating Action Button */}
      {user && (
        <button
          onClick={() => setIsCreatePostModalOpen(true)}
          className="fixed bottom-6 right-6 lg:bottom-10 lg:right-10 w-14 h-14 bg-blue-600 hover:bg-blue-700 text-white rounded-full shadow-xl shadow-blue-500/30 flex items-center justify-center transition-transform hover:scale-105 active:scale-95 z-40"
          title="Create Post"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* Modals */}
      <AuthModal 
        isOpen={isAuthModalOpen} 
        onClose={() => setIsAuthModalOpen(false)} 
        onLogin={handleLogin} 
      />
      
      <CreatePostModal
        isOpen={isCreatePostModalOpen}
        onClose={() => setIsCreatePostModalOpen(false)}
        user={user}
        token={token}
        onPostCreated={() => { fetchData(); }}
      />
    </div>
  );
}

function safeFormatDate(dateStr: string) {
  try {
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) return formatDistanceToNow(d, { addSuffix: true });
    
    // Fallback for Kaggle format "30 Jul 2017,Sunday"
    if (dateStr.includes(',')) {
      const cleanD = new Date(dateStr.split(',')[0]);
      if (!isNaN(cleanD.getTime())) return formatDistanceToNow(cleanD, { addSuffix: true });
    }
    return "recently";
  } catch (e) {
    return "recently";
  }
}

function NewsCard({ article, isBookmarked, onBookmark, token, currentUser }: { key?: string | number, article: Article, isBookmarked: boolean, onBookmark: () => void | Promise<void>, token?: string | null, currentUser?: User | null }) {
  const isPost = article.category === 'User Post';
  const sentimentColor = isPost ? '#3b82f6' : (SENTIMENT_COLORS[article.sentiment] || SENTIMENT_COLORS.Neutral);
  
  const [likes, setLikes] = useState(article.likes_count || 0);
  const [dislikes, setDislikes] = useState(article.dislikes_count || 0);
  const [commentsCount, setCommentsCount] = useState(article.comments_count || 0);
  const [interaction, setInteraction] = useState(article.user_interaction);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<CommentType[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);

  const handleInteraction = async (type: 'LIKE' | 'DISLIKE') => {
    if (!token) return alert('Please sign in to interact.');
    const endpoint = type === 'LIKE' ? 'like' : 'dislike';
    try {
      const res = await fetch(`${API_URL}/posts/${article.id}/${endpoint}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.status === 'liked') {
        setLikes(likes + 1);
        if (interaction === 'DISLIKE') setDislikes(dislikes - 1);
        setInteraction('LIKE');
      } else if (data.status === 'disliked') {
        setDislikes(dislikes + 1);
        if (interaction === 'LIKE') setLikes(likes - 1);
        setInteraction('DISLIKE');
      } else if (data.status === 'removed') {
        if (type === 'LIKE') setLikes(likes - 1);
        else setDislikes(dislikes - 1);
        setInteraction(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const loadComments = async () => {
    setLoadingComments(true);
    try {
      const res = await fetch(`${API_URL}/posts/${article.id}/comments`);
      const data = await res.json();
      setComments(data);
    } catch (err) {}
    setLoadingComments(false);
  };

  const handleToggleComments = () => {
    if (!showComments) loadComments();
    setShowComments(!showComments);
  };

  const submitComment = async () => {
    if (!token) return alert('Please sign in to comment.');
    if (!newComment.trim()) return;
    setSubmittingComment(true);
    try {
      const res = await fetch(`${API_URL}/posts/${article.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ content: newComment })
      });
      const data = await res.json();
      if (data.success) {
        setComments([...comments, data.comment]);
        setCommentsCount(commentsCount + 1);
        setNewComment('');
      }
    } catch (err) {}
    setSubmittingComment(false);
  };

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className={cn(
        "group bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 shadow-sm hover:shadow-md transition-all",
        isPost ? "border-2 border-blue-500/20 dark:border-blue-500/20" : "border border-slate-200 dark:border-slate-800"
      )}
    >
      <div className="flex justify-between items-start gap-4 mb-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
          {isPost ? (
            <span className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/30 px-3 py-1 rounded-full font-bold">
              <UserIcon className="w-3.5 h-3.5" />
              @{article.source}
            </span>
          ) : (
            <span className="text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md">
              {article.source}
            </span>
          )}
          
          {!isPost && (
            <span className="text-slate-500 dark:text-slate-400">
              {article.category}
            </span>
          )}
          <span className="text-slate-300 dark:text-slate-700">•</span>
          <span className="text-slate-500 dark:text-slate-400">
            {safeFormatDate(article.pubDate)}
          </span>
        </div>
        <button 
          onClick={onBookmark}
          className="text-slate-400 hover:text-blue-500 transition-colors p-1"
          aria-label={isBookmarked ? "Remove bookmark" : "Bookmark article"}
        >
          <Bookmark className={cn("w-5 h-5", isBookmarked && "fill-blue-500 text-blue-500")} />
        </button>
      </div>

      <a href={article.link || '#'} target={article.link ? "_blank" : "_self"} rel="noopener noreferrer" className={cn("block transition-colors", article.link && "group-hover:text-blue-600 dark:group-hover:text-blue-400")}>
        {!isPost && (
          <h2 className="text-xl sm:text-2xl font-bold leading-tight mb-3 text-slate-900 dark:text-white">
            {article.title}
          </h2>
        )}
      </a>

      <p className={cn("text-slate-600 dark:text-slate-300 leading-relaxed", isPost ? "text-lg sm:text-xl font-medium whitespace-pre-wrap" : "text-sm sm:text-base line-clamp-3 mb-4")}>
        {article.content}
      </p>

      {!isPost && (
        <div className="flex items-center gap-3 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/50">
          <div 
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border"
            style={{ 
              backgroundColor: `${sentimentColor}15`, 
              color: sentimentColor,
              borderColor: `${sentimentColor}30`
            }}
          >
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: sentimentColor }} />
            {article.sentiment}
          </div>
          
          <div className="flex-1 max-w-[100px] h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden flex">
            <div 
              className="h-full rounded-full" 
              style={{ 
                width: `${Math.abs(article.sentimentScore) * 100}%`,
                backgroundColor: sentimentColor,
                marginLeft: article.sentimentScore < 0 ? 'auto' : '0',
                marginRight: article.sentimentScore > 0 ? 'auto' : '0'
              }} 
            />
          </div>
        </div>
      )}

      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-4 sm:gap-6 text-slate-500 dark:text-slate-400">
        <button 
          onClick={() => handleInteraction('LIKE')}
          className={cn("flex items-center gap-1.5 hover:text-blue-500 transition-colors", interaction === 'LIKE' && "text-blue-600 dark:text-blue-400")}
        >
          <ThumbsUp className={cn("w-5 h-5", interaction === 'LIKE' && "fill-current")} />
          <span className="text-sm font-medium">{likes}</span>
        </button>
        
        <button 
          onClick={() => handleInteraction('DISLIKE')}
          className={cn("flex items-center gap-1.5 hover:text-red-500 transition-colors", interaction === 'DISLIKE' && "text-red-600 dark:text-red-400")}
        >
          <ThumbsDown className={cn("w-5 h-5", interaction === 'DISLIKE' && "fill-current")} />
          <span className="text-sm font-medium">{dislikes}</span>
        </button>
        
        <button 
          onClick={handleToggleComments}
          className={cn("flex items-center gap-1.5 hover:text-blue-500 transition-colors", showComments && "text-blue-600 dark:text-blue-400")}
        >
          <MessageCircle className={cn("w-5 h-5", showComments && "fill-current")} />
          <span className="text-sm font-medium">{commentsCount}</span>
        </button>
      </div>

      {showComments && (
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800/50 space-y-4">
          <div className="flex gap-3">
            <div className="w-8 h-8 shrink-0 bg-blue-100 dark:bg-blue-900/50 rounded-full flex items-center justify-center text-blue-600 font-bold uppercase text-xs">
              {currentUser ? currentUser.username.slice(0, 2) : '?'}
            </div>
            <div className="flex-1 flex gap-2">
              <input 
                type="text" 
                placeholder="Write a comment..." 
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submitComment()}
                className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-full px-4 py-1.5 text-sm outline-none focus:ring-1 focus:ring-blue-500 border border-slate-200 dark:border-slate-700 transition-all"
              />
              <button 
                onClick={submitComment}
                disabled={submittingComment || !newComment.trim()}
                className="p-1.5 text-blue-600 hover:bg-blue-50 dark:bg-blue-900/10 dark:hover:bg-blue-900/30 rounded-full disabled:opacity-50 transition-colors"
                title="Send"
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
          </div>
          
          <div className="space-y-4 mt-4">
            {loadingComments ? (
              <div className="text-center text-xs text-slate-400 py-2">Loading comments...</div>
            ) : comments.length === 0 ? (
              <div className="text-center text-xs text-slate-400 py-2">No comments yet. Be the first to reply!</div>
            ) : (
              comments.map(c => (
                <div key={c.id} className="flex gap-3">
                  <div className="w-8 h-8 shrink-0 bg-slate-200 dark:bg-slate-700 rounded-full flex items-center justify-center font-bold uppercase text-xs text-slate-600 dark:text-slate-300">
                    {c.username.slice(0, 2)}
                  </div>
                  <div className="flex-1 bg-slate-50 dark:bg-slate-800/50 px-3 py-2 rounded-2xl rounded-tl-sm text-left inline-block">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white mb-0.5">{c.username}</p>
                    <p className="text-sm text-slate-700 dark:text-slate-300">{c.content}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </motion.article>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm animate-pulse">
      <div className="flex justify-between items-start gap-4 mb-4">
        <div className="flex gap-2">
          <div className="h-6 w-20 bg-slate-200 dark:bg-slate-800 rounded-md" />
          <div className="h-6 w-16 bg-slate-200 dark:bg-slate-800 rounded-md" />
        </div>
        <div className="w-5 h-5 bg-slate-200 dark:bg-slate-800 rounded-full" />
      </div>
      <div className="h-7 bg-slate-200 dark:bg-slate-800 rounded-md w-3/4 mb-3" />
      <div className="h-7 bg-slate-200 dark:bg-slate-800 rounded-md w-1/2 mb-4" />
      <div className="space-y-2 mb-4">
        <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded-md w-full" />
        <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded-md w-full" />
        <div className="h-4 bg-slate-200 dark:bg-slate-800 rounded-md w-2/3" />
      </div>
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800/50 flex items-center gap-3">
        <div className="h-6 w-20 bg-slate-200 dark:bg-slate-800 rounded-full" />
        <div className="h-1.5 w-24 bg-slate-200 dark:bg-slate-800 rounded-full" />
      </div>
    </div>
  );
}
