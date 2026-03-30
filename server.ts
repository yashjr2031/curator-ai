import express from "express";
import multer from "multer";
import mammoth from "mammoth";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { Response } from "express";

const require = createRequire(import.meta.url);
const pdf = require("pdf-parse");

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  const upload = multer({ storage: multer.memoryStorage() });

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

  // API Routes
  app.post("/api/analyze", upload.single("resume"), async (req: any, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      let text = "";
      const buffer = req.file.buffer;
      const mimetype = req.file.mimetype;

      if (mimetype === "application/pdf") {
        const data = await pdf(buffer);
        text = data.text;
      } else if (
        mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      ) {
        const result = await mammoth.extractRawText({ buffer });
        text = result.value;
      } else if (mimetype === "text/plain") {
        text = buffer.toString("utf8");
      } else {
        return res.status(400).json({ error: "Unsupported file type" });
      }

      if (!text || text.trim().length < 50) {
        return res.status(400).json({ error: "Could not extract sufficient text from resume" });
      }

      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash-exp",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `Analyze the following resume text and provide a structured career analysis in JSON format.
                Resume Text:
                ${text}

                The JSON should include:
                - candidate_name: string
                - current_role: string
                - location: string
                - summary: string (brief professional summary)
                - resume_score: number (0-100)
                - score_label: string (e.g., "Top 1% of Talent")
                - cultural_alignment: number (0-100)
                - technical_depth: string (e.g., "Expert", "Advanced")
                - expectation_match: string (e.g., "$165k+")
                - ai_agility: string (e.g., "High", "Moderate")
                - core_competencies: string[]
                - identified_gaps: string[]
                - optimized_career_paths: array of objects { role: string, description: string, match_percentage: number }
                `,
              },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              candidate_name: { type: Type.STRING },
              current_role: { type: Type.STRING },
              location: { type: Type.STRING },
              summary: { type: Type.STRING },
              resume_score: { type: Type.NUMBER },
              score_label: { type: Type.STRING },
              cultural_alignment: { type: Type.NUMBER },
              technical_depth: { type: Type.STRING },
              expectation_match: { type: Type.STRING },
              ai_agility: { type: Type.STRING },
              core_competencies: { type: Type.ARRAY, items: { type: Type.STRING } },
              identified_gaps: { type: Type.ARRAY, items: { type: Type.STRING } },
              optimized_career_paths: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    role: { type: Type.STRING },
                    description: { type: Type.STRING },
                    match_percentage: { type: Type.NUMBER },
                  },
                },
              },
            },
          },
        },
      });

      const analysis = JSON.parse(response.text || "{}");
      res.json(analysis);
    } catch (error) {
      console.error("Analysis Error:", error);
      res.status(500).json({ error: "Failed to analyze resume" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
