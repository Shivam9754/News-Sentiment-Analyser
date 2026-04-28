import sys
import os
import sqlite3
import uuid
import random
from faker import Faker

sys.path.append(os.path.dirname(os.path.abspath(__file__)))

DB_PATH = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'news.db')

fake = Faker()

CATEGORIES = ['All', 'Technology', 'Business', 'Science', 'Top News']
SENTIMENTS = ['Positive', 'Negative', 'Neutral']
SOURCES = ['Fake News Network', 'Mock Times', 'Synthetic Herald', 'Data Tribune']
TRENDING_KEYWORDS = ['ai', 'tech', 'economy', 'politics', 'space', 'health', 'stock market', 'climate', 'social media', 'startups']

def generate_fake_data(num_entries=5000):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    print(f"Generating {num_entries} fake articles...")
    
    inserted_count = 0
    all_keywords_chosen = []
    
    for _ in range(num_entries):
        article_id = str(uuid.uuid4())
        title = fake.sentence(nb_words=8)
        content = fake.text(max_nb_chars=800)
        summary = fake.text(max_nb_chars=150)
        link = f"https://mock.local/fake/{article_id}"
        source = random.choice(SOURCES)
        category = random.choice(CATEGORIES[1:]) # Skip 'All'
        pub_date = fake.date_time_between(start_date='-30d', end_date='now').isoformat()
        
        sentiment_label = random.choice(SENTIMENTS)
        if sentiment_label == 'Positive':
            sentiment_score = random.uniform(0.1, 1.0)
        elif sentiment_label == 'Negative':
            sentiment_score = random.uniform(-1.0, -0.1)
        else:
            sentiment_score = random.uniform(-0.09, 0.09)
            
        cursor.execute("""
            INSERT INTO articles (id, title, link, source, category, pubDate, content, summary, sentiment, sentimentScore)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            article_id,
            title,
            link,
            source,
            category,
            pub_date,
            content,
            summary,
            sentiment_label,
            sentiment_score
        ))
        
        # Pick 1-3 random keywords for trending
        chosen_keywords = random.sample(TRENDING_KEYWORDS, k=random.randint(1, 3))
        all_keywords_chosen.extend(chosen_keywords)
        
        inserted_count += 1
        if inserted_count % 500 == 0:
            conn.commit()
            print(f"Inserted {inserted_count} articles...")

    # Update trending topics
    print("Updating trending topics...")
    for kw in all_keywords_chosen:
        cursor.execute("""
            INSERT INTO trending_topics (keyword, count, last_updated)
            VALUES (?, 1, CURRENT_TIMESTAMP)
            ON CONFLICT(keyword) DO UPDATE SET count = count + 1, last_updated = CURRENT_TIMESTAMP
        """, (kw,))
        
    conn.commit()
    conn.close()
    
    print(f"✅ Successfully inserted {inserted_count} fake articles and updated trending topics.")

if __name__ == "__main__":
    generate_fake_data(5000)
