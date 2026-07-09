# Lexiq

**Lexiq** is a beautiful, privacy-first, offline-capable e-book reader built for the modern web. It runs entirely in your browser without requiring a backend server, meaning your library, reading progress, highlights, and goals remain completely private and stored locally.

## Features

- **Format Support:** Seamlessly read both **PDF** and **EPUB** formats with dedicated, highly optimized rendering engines.
- **Reading Modes:** Toggle instantly between standard **Paginated View** (like a real book) and **Scroll View** (continuous vertical scrolling). Fully responsive and optimized for both desktop and mobile devices.
- **Customizable Typography & Themes:** Choose your preferred font families, adjust font sizes, and switch between carefully crafted reading themes (e.g., Ink, Paper, Sepia, Custom) for reduced eye strain.
- **Highlights & Notes:** Select text to highlight, add personal notes, and browse all your annotations in a dedicated sidebar.
- **Library Management:** Organize your library, group books into reading lists, rename files, and delete books you no longer need.
- **Progress & Goals Tracking:** Lexiq tracks your reading progress for every book. You can set personal reading goals (pages per day, books per year) and track your reading streaks and statistics natively in the app.
- **100% Offline & Local:** Powered by IndexedDB and local storage. No data is ever sent to a server.

## Tech Stack

- **React 18** (UI rendering)
- **Vite** (Build tool & development server)
- **TypeScript** (Static typing)
- **Tailwind CSS** (Styling and theming)
- **Lucide React** (Beautiful, consistent icons)
- **epub.js / react-reader** (EPUB parsing and rendering)
- **react-pdf** (PDF parsing and rendering)
- **localforage** (IndexedDB abstraction for storing large book files locally)
- **Framer Motion** (Fluid UI animations)

## Getting Started

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed on your machine.

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/abhaydesu/lexiq.git
   cd lexiq
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open your browser and navigate to `http://localhost:5173`.

### Building for Production

To create an optimized production build:
```bash
npm run build
```
You can then preview the build with:
```bash
npm run preview
```

## Contributing
Lexiq is an open-source initiative to build the best browser-based e-reader. Feel free to open issues or submit pull requests for new features, bug fixes, or UI improvements!

## License
MIT License
