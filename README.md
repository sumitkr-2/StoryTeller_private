# 📚 StoryTeller

A full-stack Medium-like platform for sharing stories with AI-powered content verification, real-time notifications, and comprehensive admin features.

## 🎯 Features

### Core Features

- 📝 **Story Creation**: Rich text editor with formatting, images, and tags
- 👤 **User Profiles**: Customizable profiles with followers/following
- 💬 **Comments**: Engage with authors through comments and replies
- 🔖 **Bookmarks**: Save stories for later reading
- 🔍 **Search**: Find stories by title, content, author, or tags

### Categories

- Fantasy
- Science Fiction
- Biography
- Real Life Stories
- Horror
- Romance
- Mystery & Thriller
- Adventure
- Comedy & Drama
- Poetry
- Non-Fiction
- And more...

### AI Features

- 🤖 **Content Verification**: AI-powered moderation for quality and appropriateness
- 📊 **Quality Assessment**: Automated feedback for authors
- ⚡ **Real-time Processing**: Instant verification results

### Admin Dashboard

- 📋 **Moderation Queue**: Review and approve/reject stories
- 👥 **User Management**: Manage users and roles
- 📈 **Analytics**: Track engagement and growth
- 💳 **Category Management**: Organize story categories

### Real-time Features

- 🔔 **Notifications**: Instant alerts for interactions
- 💬 **Messages**: Real-time messaging between users
- 📡 **Live Updates**: Auto-refresh content

## 🛠️ Tech Stack

### Frontend

- **Framework**: Next.js 14 (React)
- **Styling**: Tailwind CSS
- **State Management**: Zustand
- **UI Components**: Radix UI
- **Rich Text Editor**: TipTap
- **Animations**: Framer Motion

### Backend

- **Runtime**: Node.js + Express.js
- **Database**: MongoDB with Mongoose
- **Authentication**: JWT + bcrypt
- **Real-time**: Socket.io
- **AI Integration**: OpenAI API

### DevOps

- **Hosting**: Vercel (Frontend) + Railway (Backend)
- **Database**: MongoDB Atlas
- **Version Control**: Git + GitHub

## 📁 Project Structure

```
storyTeller/
├── frontend/                 # Next.js Frontend
│   ├── src/
│   │   ├── app/           # App Router pages
│   │   │   ├── (auth)/    # Authentication pages
│   │   │   ├── (main)/    # Main app pages
│   │   │   ├── story/      # Story pages
│   │   │   ├── profile/    # User profiles
│   │   │   └── admin/      # Admin dashboard
│   │   ├── components/     # React components
│   │   ├── hooks/          # Custom hooks
│   │   ├── lib/           # Utilities
│   │   ├── store/         # State management
│   │   └── types/         # TypeScript types
├── backend/                # Express.js Backend
│   ├── src/
│   │   ├── models/        # Mongoose models
│   │   ├── routes/        # API routes
│   │   ├── controllers/   # Route controllers
│   │   ├── middleware/    # Express middleware
│   │   ├── services/      # Business logic
│   │   ├── socket/        # Socket.io setup
│   │   └── config/        # Configuration
├── shared/                 # Shared types
└── docs/                   # Documentation
```

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)
- OpenAI API key (for AI features)

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/yourusername/storyTeller.git
   cd storyTeller
   ```

2. **Install dependencies**

   ```bash
   npm install
   cd frontend && npm install
   cd ../backend && npm install
   cd ..
   ```

3. **Set up environment variables**

   ```bash
   cp .env.example .env
   ```

   Edit `.env` with your credentials:

   ```env
   # MongoDB
   MONGODB_URI=mongodb://localhost:27017/storyteller

   # JWT
   JWT_SECRET=your-secret-key
   JWT_EXPIRES_IN=7d

   # OpenAI (for AI verification)
   OPENAI_API_KEY=sk-your-api-key

   # Frontend URL
   FRONTEND_URL=http://localhost:3000
   ```

4. **Start development servers**

   ```bash
   # Terminal 1 - Frontend
   npm run dev:frontend

   # Terminal 2 - Backend
   npm run dev:backend
   ```

5. **Open your browser**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000

## 📝 API Documentation

### Authentication

- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/logout` - Logout user
- `POST /api/auth/refresh` - Refresh token

### Stories

- `GET /api/stories` - Get all stories (with filters)
- `POST /api/stories` - Create new story
- `GET /api/stories/:id` - Get single story
- `PUT /api/stories/:id` - Update story
- `DELETE /api/stories/:id` - Delete story
- `POST /api/stories/:id/like` - Like story
- `POST /api/stories/:id/bookmark` - Bookmark story

### Users

- `GET /api/users/profile/:username` - Get user profile
- `PUT /api/users/profile` - Update profile
- `POST /api/users/:id/follow` - Follow user
- `GET /api/users/notifications` - Get notifications

### Admin

- `GET /api/admin/stories/pending` - Get pending stories
- `PUT /api/admin/stories/:id/approve` - Approve story
- `PUT /api/admin/stories/:id/reject` - Reject story
- `GET /api/admin/analytics` - Get analytics

## 🎨 Design System

### Colors

- **Primary**: Blue (#3B82F6)
- **Secondary**: Gray
- **Accent**: Indigo
- **Destructive**: Red

### Typography

- **Headings**: Inter Bold
- **Body**: Inter Regular
- **Code**: JetBrains Mono

### Components

- Cards with hover effects
- Responsive navigation
- Toast notifications
- Modal dialogs
- Form inputs

## 🔐 Security Features

- JWT authentication
- Password hashing (bcrypt)
- Rate limiting
- CORS protection
- Input validation
- XSS protection
- Helmet security headers

## 📱 Responsive Design

- Mobile-first approach
- Breakpoints: sm (640px), md (768px), lg (1024px), xl (1280px)
- Touch-friendly interactions
- Optimized images

## 🧪 Testing

```bash
# Frontend tests
cd frontend
npm test

# Backend tests
cd backend
npm test
```

## 📦 Deployment

### Frontend (Vercel)

```bash
cd frontend
vercel deploy
```

### Backend (Railway/Render)

```bash
cd backend
railway deploy
```

### Database (MongoDB Atlas)

1. Create cluster
2. Create database user
3. Whitelist IP addresses
4. Get connection string
5. Add to environment variables

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📄 License

MIT License - see LICENSE file for details.

## 🙏 Acknowledgments

- [Next.js](https://nextjs.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [MongoDB](https://www.mongodb.com/)
- [OpenAI](https://openai.com/)
- [TipTap](https://tiptap.dev/)
- [Radix UI](https://www.radix-ui.com/)

---

Made with ❤️ by StoryTeller Team
