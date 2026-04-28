# News Sentiment and Trending Analysis Web App

## 1. Introduction
NexusNews is a full-stack web application developed to ingest, analyze, and display news and user-generated posts locally. The system features an offline Natural Language Processing (NLP) pipeline running in Python, which is integrated with a React and Node.js technology stack.

## 2. Key Features
- **Local NLP Pipeline:** Utilizes Python libraries to perform sentiment analysis, LexRank summarization, and trending keyword extraction on news articles.
- **Unified Feed:** A MySQL-based architecture that seamlessly interleaves tracked news articles with user-generated posts in chronological order.
- **Authentication:** Secure user signup and login system using bcrypt password hashing and stateless JWT session tokens.
- **Social Engagement:** Users can publish posts, use hashtags (which route to the Trending Topics board), like/dislike posts, and participate in nested comment threads.
- **Responsive User Interface:** Built with Tailwind CSS and Framer Motion for clean styling and animations, and Recharts for data visualization.

## 3. Technology Stack

### Frontend
- **React 18:** Component-based UI rendering.
- **Tailwind CSS:** CSS styling for responsive UI development.
- **Framer Motion:** Animations for page transitions and modals.
- **Recharts:** Charting library to visualize Sentiment Distributions.
- **Lucide React:** SVG icon system.
- **Date-fns:** JavaScript date utility library.

### Backend
- **Node.js & Express.js:** Routing and REST API framework.
- **mysql2:** MySQL driver for Node.js used to manage feeds and relational data.
- **JWT:** Stateless API authentication.
- **bcryptjs:** Salting and hashing user passwords.

### Data & NLP Pipeline (Python)
- **vaderSentiment:** Lexicon and rule-based sentiment analysis tool.
- **Sumy:** Automatic text summarization using the LexRank algorithm.
- **YAKE!:** Light-weight unsupervised automatic keyword extraction.
- **Feedparser:** To aggregate global RSS news streams.
- **Faker & Pandas:** Dataset handling and synthetic data augmentation.

## 4. Project Structure
The repository is organized into three main directories:
- `server/`: The Node.js backend handling API requests, database queries, and authentication.
- `python_pipeline/`: The Python data layer managing NLP tasks, RSS fetching, and synthetic data generation.
- `src/`: The Vite/React frontend containing components, styling, and application logic.

## 5. Database Schema
The database uses the following primary tables:
- `articles`: Stores incoming news including title, summary, and sentiment score.
- `trending_topics`: Aggregates keywords from articles and user hashtags.
- `users`: Secure user credential storage.
- `user_posts`: Content created by registered users.
- `post_tags`: Links posts to extracted hashtags.
- `post_interactions`: Manages like and dislike states.
- `comments`: Manages interactive dialogue on posts.

## 6. Setup and Execution
To run the project locally, both Node.js and Python 3 are required. The Python environment must include dependencies such as vaderSentiment, sumy, yake, and faker.

To start the application:
1. Install JavaScript dependencies:
   ```bash
   npm install
   ```
2. Run the development server:
   ```bash
   npm run dev
   ```

The node server will gracefully execute the Python NLP scripts behind the scenes. The application will be accessible at http://localhost:3000.
