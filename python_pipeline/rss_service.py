import feedparser
from datetime import datetime

FEEDS = [
    {'url': 'http://feeds.bbci.co.uk/news/technology/rss.xml', 'category': 'Technology', 'source': 'BBC News'},
    {'url': 'http://feeds.bbci.co.uk/news/business/rss.xml', 'category': 'Business', 'source': 'BBC News'},
    {'url': 'https://search.cnbc.com/rs/search/combinedcms/view.xml?profile=120000000&id=100003114', 'category': 'Top News', 'source': 'CNBC'},
    {'url': 'http://feeds.bbci.co.uk/news/science_and_environment/rss.xml', 'category': 'Science', 'source': 'BBC News'}
]

def fetch_rss_articles(limit_per_feed=10):
    """
    Fetches the latest articles from configured RSS feeds.
    Returns: list of dicts with title, link, source, category, pubDate, content
    """
    articles = []
    
    for feed in FEEDS:
        try:
            parsed_feed = feedparser.parse(feed['url'])
            # Extract top N items
            items = parsed_feed.entries[:limit_per_feed]
            
            for item in items:
                if not hasattr(item, 'link') or not hasattr(item, 'title'):
                    continue
                    
                # Determine standard publishing date
                pub_date = getattr(item, 'published', getattr(item, 'updated', None))
                if not pub_date:
                    pub_date = datetime.utcnow().isoformat()
                    
                # Standardize content field
                content = getattr(item, 'summary', getattr(item, 'description', getattr(item, 'title', "")))
                
                article = {
                    'title': item.title,
                    'link': item.link,
                    'source': feed['source'],
                    'category': feed['category'],
                    'pubDate': pub_date,
                    'content': content
                }
                articles.append(article)
        except Exception as e:
            print(f"Failed to fetch feed {feed['url']}: {e}")
            
    return articles
