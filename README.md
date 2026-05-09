# 💬 Messenger — Full-Stack Real-Time Messaging App

A production-ready, modern messaging application inspired by Telegram and WhatsApp, built with Node.js, React, Socket.IO, and MongoDB.

---

## 🚀 Quick Start

```bash
# 1. Clone / extract the project
cd messenger

# 2. Install all dependencies
npm run install:all

# 3. Set up environment variables
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# Edit backend/.env with your credentials

# 4. Start both servers
npm run dev
```

Frontend → http://localhost:3000  
Backend API → http://localhost:5000/api

---

## 📋 Prerequisites

- **Node.js** v18+
- **MongoDB** (local or MongoDB Atlas)
- **Redis** (optional — app uses in-memory fallback)
- **Cloudinary** account (for media uploads)

---

## 🔧 Backend Environment Variables (`backend/.env`)

```env
PORT=5000
NODE_ENV=development

# MongoDB
MONGODB_URI=mongodb://localhost:27017/messenger
# OR for Atlas:
# MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/messenger

# JWT (change these in production!)
JWT_ACCESS_SECRET=your_long_random_secret_here
JWT_REFRESH_SECRET=another_long_random_secret_here
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=7d

# Redis (optional - uses in-memory if unavailable)
REDIS_URL=redis://localhost:6379

# Cloudinary (required for file uploads)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# Email (optional - for password reset)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password

# Frontend URL
CLIENT_URL=http://localhost:3000
```

## 🎨 Frontend Environment Variables (`frontend/.env`)

```env
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_SOCKET_URL=http://localhost:5000
```

---

## 📁 Project Structure

```
messenger/
├── backend/
│   ├── src/
│   │   ├── config/         # DB, Redis, Cloudinary
│   │   ├── controllers/    # Business logic
│   │   ├── middleware/     # Auth, error handling
│   │   ├── models/         # Mongoose schemas
│   │   ├── routes/         # Express routes
│   │   ├── socket/         # Socket.IO handlers
│   │   ├── utils/          # JWT, email helpers
│   │   └── server.js       # Entry point
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── chat/       # Sidebar, ChatArea, MessageBubble, etc.
│   │   │   ├── modals/     # Settings, etc.
│   │   │   └── ui/         # Avatar, etc.
│   │   ├── pages/          # Auth pages, MainLayout
│   │   ├── services/       # API, Socket
│   │   ├── store/          # Zustand stores
│   │   └── utils/          # Helpers
│   ├── public/
│   ├── .env.example
│   └── package.json
│
├── package.json            # Root scripts
└── README.md
```

---

## ✨ Features

### Authentication
- ✅ Register with name, username, email, phone, password
- ✅ Login with email or username
- ✅ JWT access + refresh token
- ✅ Secure httpOnly refresh cookie
- ✅ Forgot password via email OTP
- ✅ Auto token refresh on expiry

### Messaging
- ✅ Private chats, group chats, saved messages
- ✅ Text, images, videos, audio, voice notes, files
- ✅ Reply to messages
- ✅ Edit & delete messages (for me / for everyone)
- ✅ Message reactions (emoji)
- ✅ Forward messages
- ✅ Delivered / seen status
- ✅ Typing indicators
- ✅ Recording indicators
- ✅ Voice message recording with waveform

### UI/UX
- ✅ Dark mode first design
- ✅ Mobile-first responsive (iPhone, Android, tablet, desktop, ultra-wide)
- ✅ Chat folders (All, Personal, Groups, Archived)
- ✅ User search
- ✅ Media gallery in profile panel
- ✅ Skeleton loaders
- ✅ Smooth animations (Framer Motion)
- ✅ Browser push notifications

### Security
- ✅ Rate limiting
- ✅ Helmet (HTTP headers)
- ✅ CORS
- ✅ MongoDB injection sanitization
- ✅ bcrypt password hashing
- ✅ JWT rotation

---

## 🔌 Socket Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `message:send` | Client → Server | Send a message |
| `message:new` | Server → Client | Receive a message |
| `message:edit` | Client → Server | Edit a message |
| `message:edited` | Server → Client | Message was edited |
| `message:delete` | Client → Server | Delete a message |
| `message:deleted` | Server → Client | Message was deleted |
| `message:react` | Client → Server | React to a message |
| `message:reacted` | Server → Client | Reaction updated |
| `messages:seen` | Client → Server | Mark messages as seen |
| `typing:start` | Client → Server | User started typing |
| `typing:stop` | Client → Server | User stopped typing |
| `recording:start` | Client → Server | User started recording |
| `recording:stop` | Client → Server | User stopped recording |
| `user:online` | Server → Client | User came online |
| `user:offline` | Server → Client | User went offline |

---

## 🚢 Deployment

### Backend (Railway/Render/Fly.io)
1. Set all environment variables
2. Set `NODE_ENV=production`
3. Deploy with `npm start`

### Frontend (Vercel/Netlify)
1. Set `REACT_APP_API_URL` and `REACT_APP_SOCKET_URL` to your backend URL
2. Build: `npm run build`
3. Deploy the `build/` folder

---

## 📦 Tech Stack

| Layer | Technology |
|-------|------------|
| Backend runtime | Node.js + Express.js |
| Real-time | Socket.IO |
| Database | MongoDB + Mongoose |
| Cache | Redis (optional) |
| Auth | JWT + bcrypt |
| File storage | Cloudinary |
| Frontend | React 18 |
| Styling | Tailwind CSS |
| State management | Zustand |
| Animations | Framer Motion |
| Forms | React Hook Form + Zod |
| HTTP client | Axios |
