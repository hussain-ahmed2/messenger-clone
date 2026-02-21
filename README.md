<div align="center">
  <h1 align="center">Messenger Clone</h1>

  <p align="center">
    A high-fidelity, real-time messaging application with integrated WebRTC capabilities.
    <br />
    <a href="https://github.com/hussain-ahmed2/messenger-clone"><strong>Explore the docs »</strong></a>
    <br />
    <br />
    <a href="#-features">View Features</a>
    ·
    <a href="#-getting-started">Setup Guide</a>
    ·
    <a href="#-tech-stack">Tech Stack</a>
  </p>
</div>

<div align="center">

[![Next.js](https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.0-06B6D4?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-336791?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-3982CE?style=for-the-badge&logo=Prisma&logoColor=white)](https://www.prisma.io/)
[![Socket.io](https://img.shields.io/badge/Socket.io-010101?style=for-the-badge&logo=socket.io&logoColor=white)](https://socket.io/)

</div>

---

## 📖 Introduction

**Messenger Clone** is a state-of-the-art communication platform designed for seamless, real-time interaction. Built with modern web technologies, it offers a rich user experience comparable to leading messaging apps. From instant text delivery to high-quality peer-to-peer video calls, it is engineered for performance and reliability.

## ✨ Features

- 🚀 **Real-time Messaging**: Instant message delivery and receipt handled via Socket.io.
- 📞 **WebRTC Video/Audio Calls**: Peer-to-peer communication using `simple-peer` for low-latency calls.
- 💬 **Advanced Chat Actions**:
  - **Reactions**: Express yourself with grouped emoji reactions.
  - **Editing**: Correct your messages in-place with a clean inline editor.
  - **Soft Deletion**: Remove messages while keeping the conversation history intact.
- ⌨️ **Interactive UX**:
  - **Live Typing Indicators**: See when someone is typing in real-time.
  - **Emoji Integration**: Built-in emoji picker for rich expressions.
  - **Quick Like**: Send a thumbs-up with a single click.
  - **Auto-expanding Input**: Intelligent message box that adjusts to your content.
- 🔐 **Premium Authentication**: Secure login and registration powered by **Better-Auth**.
- 🎨 **Modern Design**: A beautiful, responsive UI built with **Tailwind CSS 4**, **Radix UI**, and **Shadcn**.

## 🚀 Tech Stack

### Frontend

- **Framework**: [Next.js 16](https://nextjs.org/) (App Router)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com/)
- **State Management**: [Zustand](https://zustand-demo.pmnd.rs/)
- **Data Fetching**: [TanStack Query v5](https://tanstack.com/query/latest)
- **Form Management**: [TanStack Form](https://tanstack.com/form/latest)
- **UI Components**: [Radix UI](https://www.radix-ui.com/), [Shadcn UI](https://ui.shadcn.com/)
- **Video/Audio**: [Simple Peer](https://github.com/feross/simple-peer)
- **Icons**: [Lucide React](https://lucide.dev/), [Tabler Icons](https://tabler.io/icons)

### Backend

- **Runtime**: [Node.js](https://nodejs.org/)
- **Framework**: [Express.js 5](https://expressjs.com/)
- **Database**: [PostgreSQL](https://www.postgresql.org/)
- **ORM**: [Prisma](https://www.prisma.io/)
- **Authentication**: [Better-Auth](https://www.better-auth.com/)
- **Real-time Engine**: [Socket.io](https://socket.io/)

---

## 🛠️ Getting Started

### Prerequisites

Ensure you have the following installed:

- **Node.js**: v18.x or higher
- **PostgreSQL**: v14.x or higher
- **Package Manager**: npm, yarn, or pnpm

### 1. Clone the Repository

```bash
git clone https://github.com/hussain-ahmed2/messenger-clone.git
cd messenger-clone
```

### 2. Backend Configuration

Navigate to the `server` directory and install dependencies:

```bash
cd server
npm install
```

Create a `.env` file:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE"
BETTER_AUTH_SECRET="your_secret_key"
BETTER_AUTH_URL="http://localhost:3000"
```

Initialize the database:

```bash
npx prisma generate
npx prisma db push
```

### 3. Frontend Configuration

Navigate to the `client` directory and install dependencies:

```bash
cd ../client
npm install
```

Create a `.env.local` file:

```env
NEXT_PUBLIC_API_URL="http://localhost:5000"
NEXT_PUBLIC_BETTER_AUTH_URL="http://localhost:3000"
```

---

## 🏃 Running the Application

For the best development experience, run both the server and client concurrently.

### Start Backend

```bash
# In /server
npm run dev
```

### Start Frontend

```bash
# In /client
npm run dev
```

Visit `http://localhost:3000` to start chatting!

---

## 📂 Project Structure

```text
messenger-clone/
├── client/              # Next.js Frontend
│   ├── components/      # UI Components (ChatArea, Sidebar, etc.)
│   ├── lib/             # Zustand stores, Socket config, Auth
│   └── public/          # Static assets
└── server/              # Express Backend
    ├── src/             # Source code
    │   ├── routes/      # API Endpoints
    │   └── index.ts     # Server entry point
    └── prisma/          # Schema and Migrations
```

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 👤 Author

**Hussain Ahmed**

- GitHub: [@hussain-ahmed2](https://github.com/hussain-ahmed2)

---

## 📝 License

Distributed under the ISC License.

---

<p align="center">Made with ❤️ for the Developer Community</p>
