import express from "express";
import cors from "cors";
import dotenv from "dotenv";
dotenv.config();

const app = express();
const PORT = 3000;

// 🔐 PUT YOUR GEMINI API KEY HERE
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
app.use(cors());
app.use(express.json());


app.get("/", (req, res) => {
  res.send("Gemini backend running ✅");
});
import { db } from "./firebase.js";
app.get("/history", async (req, res) => {
  try {
    const snapshot = await db
      .collection("simplified_notes")
      .orderBy("createdAt", "desc")
      .limit(10)
      .get();
    console.log("history count: ",snapshot.size);
    const history = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));const GEMINI_API_KEY = process.env.GEMINI_API_KEY;


    res.json(history);
  } catch (error) {
    console.error(error);
    res.json([]);
  }
});
app.post("/simplify", async (req, res) => {
  const { text, mode } = req.body;

  console.log("📥 Received:", { text, mode });

  if (!text) {
    return res.json({ output: "No input text provided" });
  }

  try {
    const prompt = `You are a study assistant.
Simplify the following content into ${mode}.
Use simple language.
Use bullet points.
Make it exam-friendly.



Content:
${text}`;

    console.log("🤖 Calling Gemini API...");

    // Using gemini-2.5-flash (the available model)
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: prompt
            }]
          }]
        })
      }
    );

    const data = await response.json();

    if (data.candidates && data.candidates[0]) {
      const output = data.candidates[0].content.parts[0].text;
      await db.collection("simplified_notes").add({
  input: text,
  output: output,
  mode: mode,
  createdAt: new Date()
});

      console.log("✅ Success!");
      res.json({ output });
    } else if (data.error) {
      console.log("❌ API Error:", data.error.message);
      res.json({ output: `Error: ${data.error.message}` });
    } else {
      console.log("❌ Unexpected response:", data);
      res.json({ output: "Unexpected API response" });
    }

  } catch (error) {
    console.error("❌ Error:", error.message);
    res.json({ output: `AI error occurred: ${error.message}` });
  }
});

app.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});
app.delete("/history", async (req, res) => {
  try {
    const snapshot = await db.collection("simplified_notes").get();

    const batch = db.batch();
    snapshot.docs.forEach(doc => {
      batch.delete(doc.ref);
    });

    await batch.commit();

    res.json({ message: "History cleared successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to clear history" });
  }
});

