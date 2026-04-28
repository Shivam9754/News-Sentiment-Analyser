import sys
import os
import sqlite3
import uuid
import json
import pandas as pd
from datetime import datetime
from pathlib import Path

# Load .env file from project root
_project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_env_path = os.path.join(_project_root, '.env')
if os.path.exists(_env_path):
    with open(_env_path) as _f:
        for _line in _f:
            _line = _line.strip()
            if _line and not _line.startswith('#') and '=' in _line:
                _k, _v = _line.split('=', 1)
                os.environ.setdefault(_k.strip(), _v.strip().strip('"'))

# Auto-create ~/.kaggle/kaggle.json from environment variables if not present
_kaggle_dir = Path.home() / '.kaggle'
_kaggle_json = _kaggle_dir / 'kaggle.json'
if not _kaggle_json.exists():
    _username = os.environ.get('KAGGLE_USERNAME', '')
    _key = os.environ.get('KAGGLE_KEY', '')
    if _username and _key:
        _kaggle_dir.mkdir(parents=True, exist_ok=True)
        with open(_kaggle_json, 'w') as _jf:
            json.dump({'username': _username, 'key': _key}, _jf)
        os.chmod(_kaggle_json, 0o600)
        print('Created ~/.kaggle/kaggle.json from environment variables.')
    else:
        print('WARNING: KAGGLE_USERNAME or KAGGLE_KEY not set. Download will likely fail.')

# Add current dir to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from nlp_service import analyze_sentiment, summarize_article, extract_trending_keywords

DATA_DIR = os.path.join(_project_root, 'data')
DB_PATH = os.path.join(_project_root, 'news.db')


def seed_database():
    os.makedirs(DATA_DIR, exist_ok=True)
    
    dataset_name = "sunnysai12345/news-summary"
    csv_file_path = os.path.join(DATA_DIR, 'news_summary.csv')
    csv_file_path2 = os.path.join(DATA_DIR, 'news_summary_more.csv')
    if not os.path.exists(csv_file_path) and not os.path.exists(csv_file_path2):
        print(f"Dataset not found locally. Attempting to download {dataset_name} using Kaggle API...")
        try:
            from kaggle.api.kaggle_api_extended import KaggleApi
            api = KaggleApi()
            api.authenticate()
            api.dataset_download_files(dataset_name, path=DATA_DIR, unzip=True)
            print("Download and unzip complete.")
        except Exception as e:
            print(f"Failed to download dataset via Kaggle API: {e}")
            print("Please ensure your kaggle.json is configured, or manually place the CSV in the 'data' folder.")
            return

    # Check which file we got
    target_csv = csv_file_path
    if not os.path.exists(csv_file_path) and os.path.exists(csv_file_path2):
        target_csv = csv_file_path2
        
    if not os.path.exists(target_csv):
        print("Required CSV file not found in 'data' directory after download attempt.")
        return
        
    print(f"Reading dataset from {target_csv}...")
    try:
        # Some Kaggle CSVs have encoding issues
        df = pd.read_csv(target_csv, encoding='latin-1')
    except Exception as e:
        df = pd.read_csv(target_csv)
        
    print(f"Loaded {len(df)} rows. Processing the first 500...")
    
    # Define columns based on 'news-summary' generic format
    # Usually it has 'headlines', 'text', 'ctext', 'date'
    text_col = 'text' if 'text' in df.columns else 'ctext' if 'ctext' in df.columns else df.columns[1]
    title_col = 'headlines' if 'headlines' in df.columns else 'title' if 'title' in df.columns else df.columns[0]
    date_col = 'date' if 'date' in df.columns else None
    
    # Limit to 500 rows to avoid extremely long seeding time
    df_subset = df.head(500)
    
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    seeded_count = 0
    all_texts_for_trending = []
    
    for index, row in df_subset.iterrows():
        title = str(row[title_col]) if pd.notnull(row[title_col]) else "Untitled"
        content = str(row[text_col]) if pd.notnull(row[text_col]) else ""
        
        # Determine pubDate
        if date_col and pd.notnull(row[date_col]):
            pub_date = str(row[date_col])
        else:
            pub_date = datetime.utcnow().isoformat()
            
        print(f"Seeding [{index+1}/500]: {title[:50]}...")
        
        # NLP Processing
        sentiment_label, sentiment_score = analyze_sentiment(content)
        summary = summarize_article(content)
        
        all_texts_for_trending.append(title + " " + content)
        
        article_id = str(uuid.uuid4())
        # mock link because kaggle datasets often lack proper links for each row
        link = f"https://mock-news.local/{article_id}"
        
        # Check if exists (by link)
        cursor.execute("SELECT id FROM articles WHERE link = ?", (link,))
        if cursor.fetchone():
            continue
            
        cursor.execute("""
            INSERT INTO articles (id, title, link, source, category, pubDate, content, summary, sentiment, sentimentScore)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            article_id,
            title,
            link,
            "Kaggle Dataset", # source
            "General",        # category
            pub_date,
            content,
            summary,
            sentiment_label,
            sentiment_score
        ))
        
        seeded_count += 1
        
        # Commit every 50 to avoid locking issues potentially
        if seeded_count % 50 == 0:
            conn.commit()

    # Extract trending keywords
    if all_texts_for_trending:
        print("Extracting trending keywords from seeded data...")
        keywords = extract_trending_keywords(all_texts_for_trending, max_keywords=15)
        for kw in keywords:
            if kw and len(kw) > 2:
                # Insert or update
                cursor.execute("""
                    INSERT INTO trending_topics (keyword, count, last_updated)
                    VALUES (?, ?, CURRENT_TIMESTAMP)
                    ON CONFLICT(keyword) DO UPDATE SET count = count + ?, last_updated = CURRENT_TIMESTAMP
                """, (kw.lower(), 5, 5)) # give higher weight to seeded keywords or just 1
                
    conn.commit()
    conn.close()
    print(f"Seeding complete. Inserted {seeded_count} articles.")

if __name__ == "__main__":
    seed_database()
