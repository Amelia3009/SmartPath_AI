/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

// Enable JSON parse middleware for incoming API payloads
app.use(express.json());

// Initialize Gemini SDK with server-side environment variables
const apiKey = process.env.GEMINI_API_KEY;

let ai: GoogleGenAI | null = null;
if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
  try {
    ai = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
    console.log("Gemini client successfully initialized on port 3000.");
  } catch (err) {
    console.error("Failed to initialize Gemini with GEMINI_API_KEY environment variable:", err);
  }
} else {
  console.warn("GEMINI_API_KEY variable is missing or empty. Server is operating in fallback/offline mode.");
}

// Ensure database/plan schemas can be translated dynamically based on guidelines
app.post('/api/generate-study-plan', async (req, res) => {
  const { subject, targetGoal, durationWeeks, difficulty, dailyHours, language, ragContent } = req.body;

  if (!subject || !targetGoal) {
    return res.status(400).json({ error: "Missing subject or targetGoal parameter." });
  }

  const lang = language === 'id' ? 'id' : 'en';

  if (!ai) {
    return res.json({
      success: false,
      fallbackStatus: "offline_api_key_missing",
      message: lang === 'id'
        ? "Kunci API (GEMINI_API_KEY) tidak terdeteksi. Silakan hubungkan API key di tab Secrets."
        : "The Gemini API Key is missing. Please configure it in the AI Studio Settings secrets panel."
    });
  }

  try {
    let promptInstructions = lang === 'id' 
      ? `Buatlah Rencana Belajar (Study Plan) interaktif kustom untuk subjek "${subject}" dengan tujuan utama "${targetGoal}".
         Durasi: ${durationWeeks} minggu. Tingkat kesulitan: ${difficulty}. Komitmen harian: ${dailyHours} jam per hari.
         Gunakan bahasa Indonesia yang jelas, profesional, dan menyemangati.
         Untuk setiap minggunya (total ${durationWeeks} minggu), berikan topik, ringkasan pendek, 2-3 target aksi belajar detail, dan 1-2 rekomendasi tautan belajar eksternal yang relevan.`
      : `Create a custom, weekly Study Plan for subject "${subject}" with the target goal "${targetGoal}".
         Duration: ${durationWeeks} weeks. Experience level: ${difficulty}. Daily commitment: ${dailyHours} hours/day.
         Use professional, motivating, and clear English academic translation style.
         For each week (total ${durationWeeks} weeks), deliver a topic, a short description, 2-3 action milestones/tasks, and 1-2 reliable external resource links.`;

    if (ragContent && ragContent.trim().length > 0) {
      promptInstructions += lang === 'id'
        ? `\n\n[DOKUMEN RUJUKAN UTAMA (RAG)]: Rencana belajar ini HARUS secara khusus didasarkan pada materi dan topik-topik spesifik yang ada di dokumen referensi berikut ini agar selaras sepenuhnya (silakan lakukan grounding/RAG):\n"""\n${ragContent.trim()}\n"""`
        : `\n\n[RAG REFERENCE GROUNDING MATERIAL]: This study plan MUST be tailored and structured exclusively using the chapters, specifications, and educational contents parsed from the following active reference document:\n"""\n${ragContent.trim()}\n"""`;
    }

    const systemPrompt = `You are an expert Educational Consultant and Academic Bridge Advisor at SmartPath AI.
      Your job is to transition students into industry professionals or higher college environments.
      You generate beautifully structured, highly relevant, concrete, and realistic weekly study guides with clear, non-generic descriptions.
      You MUST output valid, clean JSON in the exact schema specified. Keep links to real or standard educational domains (e.g., Coursera, Udemy, W3Schools, Khan Academy, freeCodeCamp, MDN, YouTube).`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: promptInstructions,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: "Brief catchy title for the study plan"
            },
            subject: {
              type: Type.STRING,
              description: "The specific study subject name"
            },
            targetGoal: {
              type: Type.STRING,
              description: "Target bridge outcome"
            },
            weeks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  weekNumber: {
                    type: Type.INTEGER,
                    description: "Ordinal week number starting from 1"
                  },
                  topic: {
                    type: Type.STRING,
                    description: "Strong structural topic for this specific week"
                  },
                  description: {
                    type: Type.STRING,
                    description: "A summary explanation (1-2 sentences) of what to study"
                  },
                  tasks: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.STRING,
                      description: "A specific actionable homework or step to check off"
                    }
                  },
                  resources: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        title: {
                          type: Type.STRING,
                          description: "Resource page, platform, or platform tutorial name"
                        },
                        type: {
                          type: Type.STRING,
                          description: "Choice among: video, article, exercise"
                        },
                        url: {
                          type: Type.STRING,
                          description: "Representative URLs (like youtube.com, w3schools.com, etc.)"
                        }
                      },
                      required: ["title", "type", "url"]
                    }
                  }
                },
                required: ["weekNumber", "topic", "description", "tasks", "resources"]
              }
            }
          },
          required: ["title", "subject", "targetGoal", "weeks"]
        }
      }
    });

    const parsedText = response.text || "{}";
    const planData = JSON.parse(parsedText.trim());

    return res.json({
      success: true,
      data: planData
    });

  } catch (error: any) {
    console.error("Error generating Study Plan with Gemini API:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "Failed to contact AI model generator."
    });
  }
});

// Dynamic bilingual quiz trivia generator route
app.post('/api/generate-quiz', async (req, res) => {
  const { topic, language, ragContent } = req.body;
  if (!topic) {
    return res.status(400).json({ error: "Missing topic parameter." });
  }

  const lang = language === 'id' ? 'id' : 'en';

  if (!ai) {
    return res.json({
      success: false,
      fallbackStatus: "offline_api_key_missing",
      message: lang === 'id'
        ? "Kunci API (GEMINI_API_KEY) tidak terdeteksi. Menggunakan kuis demo berkualitas tinggi secara luring."
        : "The Gemini API Key is missing. Using pre-loaded high-quality fallback quiz database."
    });
  }

  try {
    let promptInstructions = lang === 'id'
      ? `Buatlah kuis interaktif terdiri dari 5 pertanyaan pilihan ganda yang sangat menarik, berbobot, dan menantang mengenai topik: "${topic}".
         Setiap pertanyaan HARUS memiliki tepat 4 opsi jawaban, 1 indeks jawaban yang benar (0 hingga 3), dan penjelasan ringkas dalam bahasa Indonesia mengapa jawaban tersebut benar.`
      : `Create an interactive multiple-choice quiz with 5 challenging and highly educational questions regarding the topic: "${topic}".
         Each question MUST have exactly 4 choices, 1 correct index (integer 0 to 3), and a concise explanation in English explaining why that answer is correct.`;

    if (ragContent && ragContent.trim().length > 0) {
      promptInstructions += lang === 'id'
        ? `\n\n[DOKUMEN RUJUKAN UTAMA (RAG)]: Kuis ini HARUS dibuat khusus dengan mengambil fakta, konsep kunci, istilah ilmiah, rumus, atau detail dari teks referensi berikut (jangan buat pertanyaan di luar konteks dokumen ini):\n"""\n${ragContent.trim()}\n"""`
        : `\n\n[RAG REFERENCE GROUNDING MATERIAL]: This multiple-choice quiz MUST be formulated strictly and carefully using explicit factual details, concepts, definitions, or algorithms directly extracted from this reference document:\n"""\n${ragContent.trim()}\n"""`;
    }

    const systemPrompt = `You are an expert trivia master and academic educator at SmartPath AI.
      Your mission is to write 5 high-quality, educationally rigorous, interactive quiz questions.
      You MUST respond with valid, clean JSON according to the requested schema. Avoid any trailing comma or syntax issues in JSON.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: promptInstructions,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            topic: {
              type: Type.STRING,
              description: "The summarized topic of this quiz"
            },
            questions: {
              type: Type.ARRAY,
              description: "List of exactly 5 multiple choice trivia items",
              items: {
                type: Type.OBJECT,
                properties: {
                  question: {
                    type: Type.STRING,
                    description: "The interactive trivia question statement text"
                  },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: "Exactly 4 multiple choice options"
                  },
                  correctIndex: {
                    type: Type.INTEGER,
                    description: "Zero-based index of the correct answer option among the choices (0, 1, 2, or 3)"
                  },
                  explanation: {
                    type: Type.STRING,
                    description: "Friendly education reason indicating why this selection is correct (1-2 sentences)"
                  }
                },
                required: ["question", "options", "correctIndex", "explanation"]
              }
            }
          },
          required: ["topic", "questions"]
        }
      }
    });

    const parsedText = response.text || "{}";
    const quizResult = JSON.parse(parsedText.trim());

    return res.json({
      success: true,
      data: quizResult
    });

  } catch (error: any) {
    console.error("Error generating trivia quiz with Gemini API:", error);
    return res.status(500).json({
      success: false,
      error: error.message || "Failed to contact Gemini Trivia Generator."
    });
  }
});

// Chat / Mentor assist route
app.post('/api/chat-mentor', async (req, res) => {
  const { message, history, language, ragContent } = req.body;

  if (!message) {
    return res.status(400).json({ error: "Missing message parameter." });
  }

  const lang = language === 'id' ? 'id' : 'en';

  if (!ai) {
    return res.json({
      success: false,
      reply: lang === 'id'
        ? "Kunci API (GEMINI_API_KEY) tidak terdeteksi. Saya berjalan dalam mode demo luring. Aktifkan Gemini API key di menu Secrets di sebelah kanan bawah layar."
        : "Gemini API key is not configured in secrets. Run the API locally or add GEMINI_API_KEY to see real-time guidance!"
    });
  }

  try {
    // Translate the user context to system instruction
    let systemIns = lang === 'id'
      ? `Anda adalah SmartPath AI Reading Tutor (Tutor Baca AI/Tutor Belajar) yang ramah, pintar, dan berfokus membantu pemahaman bacaan, karir, serta akademis mahasiswa.
         Jembadani celah pemahaman mereka. Jawablah pertanyaan mahasiswa mengenai pemahaman bacaan kustom, teknik membaca cepat (speed reading), merangkum teks kompleks, pilihan matakuliah, karir tech/non-tech, kalkulus, coding, cara belajar efektif.
         Gunakan bahasa Indonesia yang akrab namun sopan, sesekali gabung istilah bahasa Inggris jika relevan (bilingual).
         Jawablah secara terstruktur menggunakan markdown.`
      : `You are the SmartPath AI Reading Tutor, an educational coach and reading specialist bridging the gap between complex texts, study methods, and professional work performance.
         Be inspiring, highly clear, professional, and empathetic. Answer inquiries on reading comprehension strategies, text summarization, career direction, software engineering, study plans, calculus tricks, standard resources.
         You should format answers properly in standard markdown. Use bilingual English and Indonesian features nicely if queried.`;

    if (ragContent && ragContent.trim().length > 0) {
      systemIns += lang === 'id'
        ? `\n\n[SISTEM GROUNDING DOKUMEN (RAG)]: Penting! Gunakan isi teks dokumen referensi berikut ini sebagai sumber utama kebenaran mutlak (RAG). Analisis konten di bawah ini untuk menjawab, merangkum, mengambil kutipan langsung, atau menyelesaikan tugas dari mahasiswa:\n"""\n${ragContent.trim()}\n"""`
        : `\n\n[RAG REFERENCE SYSTEM]: Attention! Use the following source text document content strictly as your primary knowledge source (grounding). Restrict your synthesis, summarization, quotes, or tutoring tips to this content where applicable:\n"""\n${ragContent.trim()}\n"""`;
    }

    const formattedContents: any[] = [];
    
    // Add history if present
    if (history && Array.isArray(history)) {
      history.forEach((msg: any) => {
        formattedContents.push({
          role: msg.role === 'user' ? 'user' : 'model',
          parts: [{ text: msg.text }]
        });
      });
    }

    // Add current user prompt
    formattedContents.push({
      role: 'user',
      parts: [{ text: message }]
    });

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: formattedContents,
      config: {
        systemInstruction: systemIns,
        temperature: 0.7,
      }
    });  
    return res.json({
      success: true,
      reply: response.text || "I am unable to formulate a response now."
    });

  } catch (error: any) {
    console.error("API error in mentor chat:", error);
    return res.status(500).json({
      success: false,
      reply: lang === 'id'
        ? "Maaf, terjadi kesalahan koneksi server saat menghubungi Gemini AI."
        : "Sorry, an internal connection timeout occurred while messaging the Gemini model."
    });
  }
});

// Vite Middleware implementation or Static serving
async function setupServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SmartPath AI server successfully running on http://localhost:${PORT}`);
  });
}

setupServer();
