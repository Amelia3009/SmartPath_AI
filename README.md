# SmartPath AI

Platform pembelajaran cerdas berbasis AI.

## Fitur

- **Dasbor**: Pantau progres belajar, rata-rata skor, kuis selesai, dan topik belajar secara real-time.
- **Rencana Belajar**: Buat peta jalan belajar yang dipersonalisasi sesuai kebutuhanmu.
- **Quiz AI**: Uji pengetahuan dengan kuis yang dihasilkan AI, lengkap dengan pantauan skor capaian.
- **AI Tutor**: Chat belajar AI siap menjawab pertanyaan akademis kapan saja.
- **Pustaka RAG**: Kelola dokumen pengetahuan sebagai sumber grounding untuk AI Tutor.

## Teknologi

- **Frontend**: React + Vite + Tailwind CSS.
- **Backend**: Node.js + Express.
- **AI Model**: Gemini via Google GenAI SDK.
- **RAG**: Retrieval-Augmented Generation untuk jawaban berbasis dokumen.

## Run Locally

**Prerequisites:** Node.js

**Prerequisites:** Node.js
1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
