const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Joi = require('joi');
const mongoose = require('mongoose');

const app = express();
app.use(express.json());

const JWT_SECRET = 'your-secret-key-here';
const JWT_EXPIRY = '24h';

// MongoDB Connection
mongoose.connect('mongodb://localhost:27017/blog-users', {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// User Schema
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  role: { type: String, default: 'user' },
  profile: {
    firstName: { type: String, default: '' },
    lastName: { type: String, default: '' }
  },
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);

// Seed initial users
async function seedUsers() {
  const count = await User.countDocuments();
  if (count === 0) {
    await User.insertMany([
      {
        username: 'john_doe',
        email: 'john@example.com',
        passwordHash: bcrypt.hashSync('password123', 10),
        role: 'user',
        profile: { firstName: 'John', lastName: 'Doe' }
      },
      {
        username: 'jane_smith',
        email: 'jane@example.com',
        passwordHash: bcrypt.hashSync('password123', 10),
        role: 'admin',
        profile: { firstName: 'Jane', lastName: 'Smith' }
      },
      {
        username: 'mike_wilson',
        email: 'mike@example.com',
        passwordHash: bcrypt.hashSync('password123', 10),
        role: 'user',
        profile: { firstName: 'Mike', lastName: 'Wilson' }
      }
    ]);
    console.log('✅ Seeded initial users');
  }
}

seedUsers();

// Validation schemas
const registerSchema = Joi.object({
  username: Joi.string().alphanum().min(3).max(30).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required()
});

const loginSchema = Joi.object({
  username: Joi.string().required(),
  password: Joi.string().required()
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'User Service OK', timestamp: new Date(), db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' });
});

// Register endpoint
app.post('/api/v1/users/register', async (req, res) => {
  const { error, value } = registerSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }

  try {
    // Check if username already exists
    const existingUser = await User.findOne({ username: value.username });
    if (existingUser) {
      return res.status(409).json({ error: 'Username already exists' });
    }

    // Check if email already exists
    const existingEmail = await User.findOne({ email: value.email });
    if (existingEmail) {
      return res.status(409).json({ error: 'Email already exists' });
    }

    const newUser = new User({
      username: value.username,
      email: value.email,
      passwordHash: bcrypt.hashSync(value.password, 10),
      role: 'user',
      profile: { firstName: '', lastName: '' }
    });

    await newUser.save();

    res.status(201).json({
      message: 'User registered successfully',
      user: { id: newUser._id, username: newUser.username, email: newUser.email }
    });
  } catch (err) {
    res.status(500).json({ error: 'Registration failed' });
  }
});

// Login endpoint
app.post('/api/v1/users/login', async (req, res) => {
  const { error, value } = loginSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }

  try {
    const user = await User.findOne({ username: value.username });

    if (!user || !bcrypt.compareSync(value.password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const token = jwt.sign(
      { userId: user._id.toString(), username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRY }
    );

    res.json({
      token,
      user: {
        id: user._id.toString(),
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    res.status(500).json({ error: 'Login failed' });
  }
});

// Get profile endpoint
app.get('/api/v1/users/profile', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json({
      id: user._id.toString(),
      username: user.username,
      email: user.email,
      role: user.role,
      profile: user.profile
    });
  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
});

// Update profile endpoint
app.put('/api/v1/users/profile', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    if (req.body.profile) {
      user.profile = { ...user.profile, ...req.body.profile };
      await user.save();
    }

    res.json({
      id: user._id.toString(),
      username: user.username,
      email: user.email,
      profile: user.profile
    });
  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
});

const PORT = 3001;
app.listen(PORT, () => console.log(`✅ User Service running on http://localhost:${PORT}`));
