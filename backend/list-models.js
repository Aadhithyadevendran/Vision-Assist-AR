require("dotenv").config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

async function listModels() {
  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

    const models = await genAI.listModels();

    console.log("AVAILABLE MODELS:\n");
    models.forEach((m) => {
      console.log({
        name: m.name,
        supportedGenerationMethods: m.supportedGenerationMethods,
      });
    });
  } catch (err) {
    console.error("❌ ListModels Error:", err.message);
  }
}

listModels();
