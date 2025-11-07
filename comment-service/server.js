const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const app = express();
app.use(express.json());

const JWT_SECRET = 'your-secret-key-here';

// MongoDB Connection
mongoose.connect('mongodb://localhost:27017/blog-comments', {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// Comment Schema
const commentSchema = new mongoose.Schema({
  postId: { type: String, required: true, index: true },
  authorId: { type: String, required: true },
  content: { type: String, required: true },
  parentId: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const Comment = mongoose.model('Comment', commentSchema);

// Seed initial comments
async function seedComments() {
  const count = await Comment.countDocuments();
  if (count === 0) {
    const posts = ['1', '2', '3']; // Assuming these post IDs exist
    
    await Comment.insertMany([
      {
        postId: posts[0],
        authorId: '2',
        content: 'Great introduction to microservices! This really helped clarify the benefits.',
        parentId: null
      },
      {
        postId: posts[0],
        authorId: '3',
        content: 'I agree! The scalability benefits are huge, especially for large applications.',
        parentId: null
      },
      {
        postId: posts[1],
        authorId: '1',
        content: 'Love the React tips! The part about performance optimization was particularly useful.',
        parentId: null
      },
      {
        postId: posts[1],
        authorId: '3',
        content: 'Which React version are these practices for? React 18?',
        parentId: null
      },
      {
        postId: posts[2],
        authorId: '2',
        content: 'Node.js and Express are such a solid combination. Have you tried Fastify as an alternative?',
        parentId: null
      }
    ]);
    console.log('✅ Seeded initial comments');
  }
}

seedComments();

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
  res.json({ status: 'Comment Service OK', timestamp: new Date(), db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});

// Get all comments for a specific post
app.get('/api/v1/comments/post/:postId', async (req, res) => {
  try {
    const comments = await Comment.find({ postId: req.params.postId }).sort({ createdAt: -1 });

    res.json({
      comments: comments.map(c => ({
        id: c._id.toString(),
        postId: c.postId,
        authorId: c.authorId,
        content: c.content,
        parentId: c.parentId,
        createdAt: c.createdAt
      })),
      total: comments.length
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch comments' });
  }
});

// Get single comment by ID
app.get('/api/v1/comments/:id', async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    res.json({
      id: comment._id.toString(),
      postId: comment.postId,
      authorId: comment.authorId,
      content: comment.content,
      parentId: comment.parentId,
      createdAt: comment.createdAt
    });
  } catch (err) {
    res.status(404).json({ error: 'Comment not found' });
  }
});

// Create new comment (protected)
app.post('/api/v1/comments', authMiddleware, async (req, res) => {
  const { postId, content, parentId } = req.body;

  if (!postId || !content) {
    return res.status(400).json({ error: 'PostId and content are required' });
  }

  try {
    const newComment = new Comment({
      postId,
      authorId: req.user.userId,
      content,
      parentId: parentId || null
    });

    await newComment.save();

    res.status(201).json({
      id: newComment._id.toString(),
      postId: newComment.postId,
      authorId: newComment.authorId,
      content: newComment.content,
      parentId: newComment.parentId,
      createdAt: newComment.createdAt
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create comment' });
  }
});

// Update comment (protected, owner only)
app.put('/api/v1/comments/:id', authMiddleware, async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    if (comment.authorId !== req.user.userId) {
      return res.status(403).json({ error: 'You can only update your own comments' });
    }

    comment.content = req.body.content || comment.content;
    comment.updatedAt = new Date();

    await comment.save();

    res.json({
      id: comment._id.toString(),
      postId: comment.postId,
      authorId: comment.authorId,
      content: comment.content,
      createdAt: comment.createdAt,
      updatedAt: comment.updatedAt
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update comment' });
  }
});

// Delete comment (protected, owner only)
app.delete('/api/v1/comments/:id', authMiddleware, async (req, res) => {
  try {
    const comment = await Comment.findById(req.params.id);

    if (!comment) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    if (comment.authorId !== req.user.userId) {
      return res.status(403).json({ error: 'You can only delete your own comments' });
    }

    await Comment.findByIdAndDelete(req.params.id);

    res.json({ message: 'Comment deleted successfully', comment: { id: comment._id.toString() } });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete comment' });
  }
});

const PORT = 3003;
app.listen(PORT, () => console.log(`✅ Comment Service running on http://localhost:${PORT}`));
