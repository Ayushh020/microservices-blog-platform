import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import './App.css';

const API_URL = 'http://localhost:8080';

const api = axios.create({ baseURL: API_URL });
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

function Login({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('john_doe');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('password123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = isLogin ? '/api/v1/users/login' : '/api/v1/users/register';
      const payload = isLogin ? { username, password } : { username, email, password };
      const response = await axios.post(API_URL + endpoint, payload);
      if (isLogin) {
        localStorage.setItem('token', response.data.token);
        localStorage.setItem('user', JSON.stringify(response.data.user));
        onLogin(response.data.user);
        navigate('/');
      } else {
        setIsLogin(true);
        setError('Registration successful! Please login.');
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Operation failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <h2>{isLogin ? '🔐 Login' : '📝 Register'}</h2>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Username</label>
            <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Enter username" required />
          </div>
          {!isLogin && (
            <div className="form-group">
              <label>Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Enter email" required />
            </div>
          )}
          <div className="form-group">
            <label>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" required />
          </div>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Processing...' : (isLogin ? 'Login' : 'Register')}
          </button>
        </form>
        {error && <p className={error.includes('successful') ? 'success' : 'error'}>{error}</p>}
        <p className="auth-toggle">
          {isLogin ? "Don't have an account? " : "Already have an account? "}
          <span onClick={() => { setIsLogin(!isLogin); setError(''); }}>{isLogin ? 'Register' : 'Login'}</span>
        </p>
        {isLogin && <div className="demo-credentials"></div>}
      </div>
    </div>
  );
}

function Header({ user, onLogout }) {
  return (
    <header className="header">
      <div className="header-content">
        <Link to="/" className="logo">📝 MicroBlog</Link>
        <nav>
          <Link to="/">Home</Link>
          <Link to="/create">Create</Link>
          <Link to="/my-posts">My Posts</Link>
          <Link to="/profile">Profile</Link>
        </nav>
        <div className="user-menu">
          <span>👤 {user.username}</span>
          <button onClick={onLogout} className="btn-secondary">Logout</button>
        </div>
      </div>
    </header>
  );
}

function Dashboard() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    fetchPosts();
  }, []);

  const fetchPosts = async () => {
    try {
      const response = await api.get('/api/v1/posts?limit=20');
      setPosts(response.data.posts || []);
    } catch (err) {
      console.error('Failed to fetch posts');
    } finally {
      setLoading(false);
    }
  };

  const filteredPosts = posts.filter(post =>
    post.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    post.content.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>🌟 Latest Blog Posts</h1>
        <input type="text" placeholder="🔍 Search..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="search-bar" />
      </div>
      {loading ? <div className="loading">Loading...</div> : filteredPosts.length > 0 ? (
        <div className="posts-grid">
          {filteredPosts.map(post => (
            <div key={post.id} className="post-card" onClick={() => navigate(`/post/${post.id}`)}>
              <h3>{post.title}</h3>
              <p className="post-excerpt">{post.content.substring(0, 150)}...</p>
              <div className="post-meta">
                <span>👤 User {post.authorId}</span>
                <span>📅 {new Date(post.createdAt).toLocaleDateString()}</span>
              </div>
              {post.tags && post.tags.length > 0 && (
                <div className="tags">{post.tags.map((tag, i) => <span key={i} className="tag">#{tag}</span>)}</div>
              )}
            </div>
          ))}
        </div>
      ) : <div className="empty-state"><h3>No posts found</h3></div>}
    </div>
  );
}

function CreatePost() {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const navigate = useNavigate();
  const { id } = useParams();

  useEffect(() => {
    if (id) fetchPost();
  }, [id]);

  const fetchPost = async () => {
    try {
      const response = await api.get(`/api/v1/posts/${id}`);
      setTitle(response.data.title);
      setContent(response.data.content);
      setTags(response.data.tags?.join(', ') || '');
    } catch (err) {
      setError('Failed to load post');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { title, content, tags: tags.split(',').map(t => t.trim()).filter(t => t) };
      if (id) {
        await api.put(`/api/v1/posts/${id}`, payload);
        setSuccess('Updated!');
      } else {
        await api.post('/api/v1/posts', payload);
        setSuccess('Created!');
      }
      setTimeout(() => navigate('/my-posts'), 1500);
    } catch (err) {
      setError('Failed to save');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="create-post">
      <h2>{id ? '✏️ Edit Post' : '✨ Create Post'}</h2>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Title *</label>
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div className="form-group">
          <label>Content *</label>
          <textarea value={content} onChange={(e) => setContent(e.target.value)} rows="12" required />
        </div>
        <div className="form-group">
          <label>Tags</label>
          <input type="text" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="javascript, react" />
        </div>
        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={loading}>{loading ? 'Saving...' : 'Save'}</button>
          <button type="button" className="btn-secondary" onClick={() => navigate(-1)}>Cancel</button>
        </div>
      </form>
      {error && <p className="error">{error}</p>}
      {success && <p className="success">{success}</p>}
    </div>
  );
}

function PostDetail({ user }) {
  const { id } = useParams();
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchData();
  }, [id]);

  const fetchData = async () => {
    try {
      const [p, c] = await Promise.all([api.get(`/api/v1/posts/${id}`), api.get(`/api/v1/comments/post/${id}`)]);
      setPost(p.data);
      setComments(c.data.comments || []);
    } catch (err) {
      console.error('Failed to load');
    } finally {
      setLoading(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    try {
      await api.post('/api/v1/comments', { postId: id, content: newComment });
      setNewComment('');
      fetchData();
    } catch (err) {
      console.error('Failed to add comment');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Delete post?')) return;
    try {
      await api.delete(`/api/v1/posts/${id}`);
      navigate('/my-posts');
    } catch (err) {
      console.error('Failed to delete');
    }
  };

  if (loading) return <div className="loading">Loading...</div>;
  if (!post) return <div className="error">Post not found</div>;

  return (
    <div className="post-detail">
      <button onClick={() => navigate(-1)} className="back-button">← Back</button>
      <div className="post-content">
        <h1>{post.title}</h1>
        <div className="post-meta">
          <span>👤 User {post.authorId}</span>
          <span>📅 {new Date(post.createdAt).toLocaleDateString()}</span>
        </div>
        {post.tags && <div className="tags">{post.tags.map((t, i) => <span key={i} className="tag">#{t}</span>)}</div>}
        <div className="post-body">{post.content}</div>
        {post.authorId === user.id && (
          <div className="post-actions">
            <button onClick={() => navigate(`/edit/${id}`)} className="btn-primary">✏️ Edit</button>
            <button onClick={handleDelete} className="btn-danger">🗑️ Delete</button>
          </div>
        )}
      </div>
      <div className="comments-section">
        <h3>💬 Comments ({comments.length})</h3>
        <form onSubmit={handleAddComment} className="comment-form">
          <textarea value={newComment} onChange={(e) => setNewComment(e.target.value)} placeholder="Comment..." rows="3" required />
          <button type="submit" className="btn-primary">Post</button>
        </form>
        <div className="comments-list">
          {comments.map(c => (
            <div key={c.id} className="comment">
              <div className="comment-header">
                <span>👤 User {c.authorId}</span>
                <span>{new Date(c.createdAt).toLocaleDateString()}</span>
              </div>
              <p>{c.content}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MyPosts({ user }) {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchMyPosts();
  }, []);

  const fetchMyPosts = async () => {
    try {
      const response = await api.get('/api/v1/posts');
      setPosts((response.data.posts || []).filter(p => p.authorId === user.id));
    } catch (err) {
      console.error('Failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="dashboard">
      <h1>📝 My Posts</h1>
      {loading ? <div className="loading">Loading...</div> : posts.length > 0 ? (
        <div className="posts-grid">
          {posts.map(post => (
            <div key={post.id} className="post-card" onClick={() => navigate(`/post/${post.id}`)}>
              <h3>{post.title}</h3>
              <p>{post.content.substring(0, 100)}...</p>
              <div className="post-meta"><span>📅 {new Date(post.createdAt).toLocaleDateString()}</span></div>
            </div>
          ))}
        </div>
      ) : <div className="empty-state"><h3>No posts yet</h3><button onClick={() => navigate('/create')} className="btn-primary">Create First Post</button></div>}
    </div>
  );
}

function Profile({ user }) {
  return (
    <div className="profile">
      <h1>👤 Profile</h1>
      <div className="profile-card">
        <p><strong>Username:</strong> {user.username}</p>
        <p><strong>Email:</strong> {user.email}</p>
        <p><strong>Role:</strong> {user.role}</p>
        <p><strong>User ID:</strong> {user.id}</p>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('user');
    return saved ? JSON.parse(saved) : null;
  });

  const handleLogin = (userData) => setUser(userData);
  
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  return (
    <BrowserRouter>
      {user && <Header user={user} onLogout={handleLogout} />}
      <div className="container">
        <Routes>
          <Route path="/login" element={!user ? <Login onLogin={handleLogin} /> : <Navigate to="/" />} />
          <Route path="/" element={user ? <Dashboard user={user} /> : <Navigate to="/login" />} />
          <Route path="/create" element={user ? <CreatePost user={user} /> : <Navigate to="/login" />} />
          <Route path="/edit/:id" element={user ? <CreatePost user={user} /> : <Navigate to="/login" />} />
          <Route path="/post/:id" element={user ? <PostDetail user={user} /> : <Navigate to="/login" />} />
          <Route path="/my-posts" element={user ? <MyPosts user={user} /> : <Navigate to="/login" />} />
          <Route path="/profile" element={user ? <Profile user={user} /> : <Navigate to="/login" />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

