const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const app = express();
app.use(express.json());

const JWT_SECRET = 'your-secret-key-here';

// MongoDB Connection
mongoose.connect('mongodb://localhost:27017/blog-posts', {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// Post Schema
const postSchema = new mongoose.Schema({
  title: { type: String, required: true },
  content: { type: String, required: true },
  authorId: { type: String, required: true },
  slug: { type: String },
  tags: [{ type: String }],
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const Post = mongoose.model('Post', postSchema);

// Seed initial posts
async function seedPosts() {
  const count = await Post.countDocuments();
  if (count === 0) {
    await Post.insertMany([
      {
        title: 'Introduction to Microservices Architecture',
        content: 'Microservices architecture is a method of developing software systems that tries to focus on building single-function modules with well-defined interfaces and operations. This approach helps in building scalable and maintainable applications. Each service runs independently and communicates through APIs.',
        authorId: '1',
        slug: 'introduction-to-microservices',
        tags: ['microservices', 'architecture', 'backend']
      },
      {
        title: 'React Best Practices for 2024',
        content: 'React continues to evolve, and with it come new patterns and best practices. In this post, we will explore the latest recommended approaches for building React applications including hooks, context, and performance optimization. Learn how to write clean, maintainable React code.',
        authorId: '2',
        slug: 'react-best-practices-2024',
        tags: ['react', 'frontend', 'javascript']
      },
      {
        title: 'Building APIs with Node.js and Express',
        content: 'Node.js and Express provide a powerful combination for building RESTful APIs. Learn how to structure your backend services, implement authentication, and handle data persistence effectively. We will cover middleware, routing, error handling, and best practices for production.',
        authorId: '1',
        slug: 'building-apis-nodejs-express',
        tags: ['nodejs', 'express', 'api']
      }
    ]);
    console.log('✅ Seeded initial posts');
  }
}

seedPosts();

// Auth middleware
const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
};

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'Post Service OK', timestamp: new Date(), db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});

// Get all posts with pagination
app.get('/api/v1/posts', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    const posts = await Post.find().sort({ createdAt: -1 }).skip(skip).limit(limit);
    const total = await Post.countDocuments();

    res.json({
      posts: posts.map(p => ({
        id: p._id.toString(),
        title: p.title,
        content: p.content,
        authorId: p.authorId,
        slug: p.slug,
        tags: p.tags,
        createdAt: p.createdAt
      })),
      total,
      page,
      pages: Math.ceil(total / limit)
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch posts' });
  }
});

// Get single post by ID
app.get('/api/v1/posts/:id', async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    res.json({
      id: post._id.toString(),
      title: post.title,
      content: post.content,
      authorId: post.authorId,
      slug: post.slug,
      tags: post.tags,
      createdAt: post.createdAt
    });
  } catch (err) {
    res.status(404).json({ error: 'Post not found' });
  }
});

// Create new post (protected)
app.post('/api/v1/posts', authMiddleware, async (req, res) => {
  const { title, content, tags } = req.body;

  if (!title || !content) {
    return res.status(400).json({ error: 'Title and content are required' });
  }

  try {
    const newPost = new Post({
      title,
      content,
      authorId: req.user.userId,
      slug: title.toLowerCase().replace(/\s+/g, '-'),
      tags: tags || []
    });

    await newPost.save();

    res.status(201).json({
      id: newPost._id.toString(),
      title: newPost.title,
      content: newPost.content,
      authorId: newPost.authorId,
      slug: newPost.slug,
      tags: newPost.tags,
      createdAt: newPost.createdAt
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create post' });
  }
});

// Update post (protected, owner only)
app.put('/api/v1/posts/:id', authMiddleware, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    if (post.authorId !== req.user.userId) {
      return res.status(403).json({ error: 'You can only update your own posts' });
    }

    post.title = req.body.title || post.title;
    post.content = req.body.content || post.content;
    post.tags = req.body.tags || post.tags;
    post.updatedAt = new Date();

    await post.save();

        res.json({
      id: post._id.toString(),
      title: post.title,
      content: post.content,
      authorId: post.authorId,
      tags: post.tags,
      createdAt: post.createdAt,
      updatedAt: post.updatedAt
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update post' });
  }
});

// Delete post (protected, owner only)
app.delete('/api/v1/posts/:id', authMiddleware, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);

    if (!post) {
      return res.status(404).json({ error: 'Post not found' });
    }

    if (post.authorId !== req.user.userId) {
      return res.status(403).json({ error: 'You can only delete your own posts' });
    }

    await Post.findByIdAndDelete(req.params.id);

    res.json({ message: 'Post deleted successfully', post: { id: post._id.toString(), title: post.title } });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete post' });
  }
});

const PORT = 3002;
app.listen(PORT, () => console.log(`✅ Post Service running on http://localhost:${PORT}`));
