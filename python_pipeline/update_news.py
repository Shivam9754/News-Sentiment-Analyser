import sys
import os
import sqlite3
import uuid

# Add current dir to path to import local modules regardless of where script is run
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from rss_service import fetch_rss_articles
from nlp_service import analyze_sentiment, summarize_article, extract_trending_keywords

DB_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'news.db')

def update_db_with_latest_news():
    print("Fetching latest RSS articles...")
    articles = fetch_rss_articles(limit_per_feed=10)
    
    if not articles:
        print("No articles fetched.")
        return 0
        
    print(f"Fetched {len(articles)} articles. Processing...")
    
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    new_articles_count = 0
    all_texts_for_trending = []
    
    for article in articles:
        # Check if article already exists
        cursor.execute("SELECT id FROM articles WHERE link = ?", (article['link'],))
        if cursor.fetchone():
            continue
            
        print(f"Analyzing: {article['title']}")
        
        # NLP Processing
        sentiment_label, sentiment_score = analyze_sentiment(article['content'])
        summary = summarize_article(article['content'])
        
        # Prep text for trending keywords
        if article['title'] and article['content']:
            all_texts_for_trending.append(article['title'] + " " + article['content'])
        
        article_id = str(uuid.uuid4())
        
        cursor.execute("""
            INSERT INTO articles (id, title, link, source, category, pubDate, content, summary, sentiment, sentimentScore)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            article_id,
            article['title'],
            article['link'],
            article['source'],
            article['category'],
            article['pubDate'],
            article['content'],
            summary,
            sentiment_label,
            sentiment_score
        ))
        
        new_articles_count += 1

    # Extract overall trending keywords from these new articles
    if new_articles_count > 0 and all_texts_for_trending:
        keywords = extract_trending_keywords(all_texts_for_trending)
        for kw in keywords:
            if kw and len(kw) > 2:
                # Insert or update
                cursor.execute("""
                    INSERT INTO trending_topics (keyword, count, last_updated)
                    VALUES (?, 1, CURRENT_TIMESTAMP)
                    ON CONFLICT(keyword) DO UPDATE SET count = count + 1, last_updated = CURRENT_TIMESTAMP
                """, (kw.lower(),))
                
    conn.commit()
    conn.close()
    
    print(f"News update complete. Added {new_articles_count} new articles.")
    return new_articles_count

if __name__ == "__main__":
    update_db_with_latest_news()
