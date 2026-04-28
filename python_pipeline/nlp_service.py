import os
from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer
from sumy.parsers.plaintext import PlaintextParser
from sumy.nlp.tokenizers import Tokenizer
from sumy.summarizers.lex_rank import LexRankSummarizer
import yake

# Initialize components once to improve performance
_analyzer = SentimentIntensityAnalyzer()
_summarizer = LexRankSummarizer()
_keyword_extractor = yake.KeywordExtractor(lan="en", n=2, dedupLim=0.9, top=5, features=None)

def analyze_sentiment(text):
    """
    Analyzes the text and returns sentiment label and compound score.
    Returns: (label: str, score: float)
    """
    if not text:
        return "Neutral", 0.0
        
    scores = _analyzer.polarity_scores(text)
    compound = scores['compound']
    
    if compound >= 0.05:
        label = "Positive"
    elif compound <= -0.05:
        label = "Negative"
    else:
        label = "Neutral"
        
    return label, compound

def summarize_article(text, sentences_count=3):
    """
    Summarizes the article to a few sentences using LexRank.
    Returns: (summary: str)
    """
    if not text or len(text.strip()) < 50:
        return text or ""
        
    try:
        parser = PlaintextParser.from_string(text, Tokenizer("english"))
        summary_sentences = _summarizer(parser.document, sentences_count)
        return " ".join([str(sentence) for sentence in summary_sentences])
    except Exception as e:
        print(f"Summarization error: {e}")
        # Fallback to the first few characters
        return text[:200] + "..."

def extract_trending_keywords(text_list, max_keywords=5):
    """
    Extracts top keywords from a list of strings using YAKE.
    Returns: list of keyword strings
    """
    if not text_list:
        return []
        
    combined_text = " ".join([str(t) for t in text_list if t])
    if not combined_text.strip():
        return []
        
    try:
        keywords = _keyword_extractor.extract_keywords(combined_text)
        # yake returns (keyword, score) where lower score is better
        # We also need to get the requested max_keywords size properly
        # if the default extractor gave us more or fewer
        return [kw[0] for kw in keywords][:max_keywords]
    except Exception as e:
        print(f"Keyword extraction error: {e}")
        return []
