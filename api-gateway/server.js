const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());

const REQUEST_TIMEOUT = 5000;
const SERVICES = {
  user: 'http://localhost:3001',
  post: 'http://localhost:3002',
  comment: 'http://localhost:3003'
};

// Request logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'Gateway OK', timestamp: new Date() });
});

// User routes
app.post('/api/v1/users/register', async (req, res) => {
  try {
    const response = await axios.post(`${SERVICES.user}/api/v1/users/register`, req.body, { timeout: REQUEST_TIMEOUT });
    res.status(response.status).json(response.data);
  } catch (error) {
    res.status(error.response?.status || 500).json({ error: 'User service error' });
  }
});

app.post('/api/v1/users/login', async (req, res) => {
  try {
    const response = await axios.post(`${SERVICES.user}/api/v1/users/login`, req.body, { timeout: REQUEST_TIMEOUT });
    res.status(response.status).json(response.data);
  } catch (error) {
    res.status(error.response?.status || 500).json({ error: 'Login failed' });
  }
});

app.get('/api/v1/users/profile', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const response = await axios.get(`${SERVICES.user}/api/v1/users/profile`, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: REQUEST_TIMEOUT
    });
    res.json(response.data);
  } catch (error) {
    res.status(401).json({ error: 'Unauthorized' });
  }
});

// Post routes
app.get('/api/v1/posts', async (req, res) => {
  try {
    const response = await axios.get(`${SERVICES.post}/api/v1/posts`, { 
      params: req.query,
      timeout: REQUEST_TIMEOUT 
    });
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: 'Post service error' });
  }
});

app.get('/api/v1/posts/:id', async (req, res) => {
  try {
    const response = await axios.get(`${SERVICES.post}/api/v1/posts/${req.params.id}`, { 
      timeout: REQUEST_TIMEOUT 
    });
    res.json(response.data);
  } catch (error) {
    res.status(404).json({ error: 'Post not found' });
  }
});

app.post('/api/v1/posts', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const response = await axios.post(`${SERVICES.post}/api/v1/posts`, req.body, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: REQUEST_TIMEOUT
    });
    res.status(201).json(response.data);
  } catch (error) {
    res.status(error.response?.status || 500).json({ error: 'Failed to create post' });
  }
});

app.put('/api/v1/posts/:id', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const response = await axios.put(`${SERVICES.post}/api/v1/posts/${req.params.id}`, req.body, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: REQUEST_TIMEOUT
    });
    res.json(response.data);
  } catch (error) {
    res.status(error.response?.status || 500).json({ error: 'Failed to update post' });
  }
});

app.delete('/api/v1/posts/:id', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const response = await axios.delete(`${SERVICES.post}/api/v1/posts/${req.params.id}`, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: REQUEST_TIMEOUT
    });
    res.json(response.data);
  } catch (error) {
    res.status(error.response?.status || 500).json({ error: 'Failed to delete post' });
  }
});

// Comment routes
app.get('/api/v1/comments/post/:postId', async (req, res) => {
  try {
    const response = await axios.get(
      `${SERVICES.comment}/api/v1/comments/post/${req.params.postId}`,
      { timeout: REQUEST_TIMEOUT }
    );
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: 'Comment service error' });
  }
});

app.post('/api/v1/comments', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const response = await axios.post(`${SERVICES.comment}/api/v1/comments`, req.body, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: REQUEST_TIMEOUT
    });
    res.status(201).json(response.data);
  } catch (error) {
    res.status(error.response?.status || 500).json({ error: 'Failed to create comment' });
  }
});

app.put('/api/v1/comments/:id', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const response = await axios.put(`${SERVICES.comment}/api/v1/comments/${req.params.id}`, req.body, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: REQUEST_TIMEOUT
    });
    res.json(response.data);
  } catch (error) {
    res.status(error.response?.status || 500).json({ error: 'Failed to update comment' });
  }
});

app.delete('/api/v1/comments/:id', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const response = await axios.delete(`${SERVICES.comment}/api/v1/comments/${req.params.id}`, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: REQUEST_TIMEOUT
    });
    res.json(response.data);
  } catch (error) {
    res.status(error.response?.status || 500).json({ error: 'Failed to delete comment' });
  }
});

const PORT = 8080;
app.listen(PORT, () => console.log(`✅ API Gateway running on http://localhost:${PORT}`));
