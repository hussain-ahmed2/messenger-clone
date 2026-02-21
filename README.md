# Messenger Clone

A high-fidelity, real-time messaging application built with Next.js, Express, and Socket.io. This project features advanced messaging capabilities including live typing indicators, message reactions, editing, and soft deletion.

## ✨ Features

- **Real-time Messaging**: Instant message delivery powered by Socket.io.
- **Advanced Message Actions**:
  - **Reactions**: Grouped emoji reactions on any message.
  - **Editing**: Edit sent messages in-place with a dedicated UI.
  - **Soft Deletion**: Remove messages while maintaining conversation flow.
- **Interactive UI**:
  - **Typing Indicators**: Live "user is typing" status in both the chat area and sidebar.
  - **Auto-expanding Input**: Modern Shadcn Textarea that grows as you type.
  - **Emoji Picker**: Quick access to a full range of emojis.
  - **Quick Like**: Single-click thumbs-up reaction button.
- **Authentication**: Seamless login and registration powered by Better-Auth.
- **Modern Aesthetics**: Premium design system using Tailwind CSS 4 and Radix UI primitives.
- **Video/Audio Calls**: Integrated WebRTC support for peer-to-peer calls.

## 🚀 Tech Stack

### Frontend

- **Framework**: [Next.js](https://nextjs.org/) (App Router)
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com/)
- **State Management**: [Zustand](https://zustand-demo.pmnd.rs/)
- **Data Fetching**: [TanStack Query](https://tanstack.com/query/latest)
- **Real-time**: [Socket.io-client](https://socket.io/)
- **Components**: [Radix UI](https://www.radix-ui.com/) & [Lucide Icons](https://lucide.dev/)

### Backend

- **Server**: [Express.js](https://expressjs.com/)
- **Database**: [PostgreSQL](https://www.postgresql.org/) with [Prisma ORM](https://www.prisma.io/)
- **Auth**: [Better-Auth](https://www.better-auth.com/)
- **Real-time**: [Socket.io](https://socket.io/)

## 🛠️ Installation & Setup

### Prerequisites

- Node.js (v18 or later)
- PostgreSQL database
- npm, yarn, or pnpm

### 1. Clone the repository

```bash
git clone <repository-url>
cd messenger-clone
```

### 2. Server Setup

```bash
cd server
npm install
```

Create a `.env` file in the `server` directory:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/messenger_db"
BETTER_AUTH_SECRET="your-secret"
BETTER_AUTH_URL="http://localhost:3000"
```

Initialize the database:

```bash
npx prisma generate
npx prisma db push
```

### 3. Client Setup

```bash
cd ../client
npm install
```

Create a `.env.local` file in the `client` directory:

```env
NEXT_PUBLIC_API_URL="http://localhost:5000"
NEXT_PUBLIC_BETTER_AUTH_URL="http://localhost:3000"
```

## 🏃 Running the Application

### Start the Backend

From the `server` directory:

```bash
npm run dev
```

### Start the Frontend

From the `client` directory:

```bash
npm run dev
```

The application will be available at `http://localhost:3000`.

## 📂 Project Structure

- `/client`: Next.js frontend application.
  - `/components/chat`: Core chat components (Area, Sidebar, Shell).
  - `/lib`: Store, socket, and auth configurations.
- `/server`: Express backend application.
  - `/src/routes`: API endpoints for messages, users, etc.
  - `/prisma`: Database schema and migrations.
