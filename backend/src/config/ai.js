
export const generateAIResponse = async (messages) => {
  const apiKey = process.env.OPENROUTER_API_KEY;
  const model = process.env.OPENROUTER_MODEL;

  const startTime = Date.now();

  console.log("\n========================================");
  console.log("[AI] OPENROUTER REQUEST STARTED");
  console.log("[AI] Model:", model || "Not configured");
  console.log("[AI] Messages:", messages.length);
  console.log("[AI] Time:", new Date().toLocaleTimeString());
  console.log("========================================");

  if (!apiKey || !model) {
    console.error("[AI] API key or model is missing");

    throw new Error("OpenRouter API key or model is missing");
  }

  try {
    console.log("[AI] Sending request to OpenRouter...");
    console.log("[AI] Waiting for AI response...");

    const response = await fetch(
      "https://openrouter.ai/api/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "X-OpenRouter-Title": "AI Codebase Doctor"
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: 0.3,
          max_tokens: 1500
        })
      }
    );

    const responseTime = ((Date.now() - startTime) / 1000).toFixed(2);

    console.log("[AI] OpenRouter response received");
    console.log("[AI] HTTP Status:", response.status);
    console.log("[AI] Response time:", `${responseTime}s`);

    console.log("[AI] Reading response data...");

    const data = await response.json();

    if (!response.ok) {
      console.error("[AI] OpenRouter returned an error");
      console.error("[AI] Status:", response.status);
      console.error("[AI] Error:", data);

      throw new Error(
        data.error?.message ||
        `OpenRouter request failed: ${response.status}`
      );
    }

    const answer = data.choices?.[0]?.message?.content;

    if (!answer) {
      console.error("[AI] OpenRouter returned an empty answer");

      throw new Error("AI returned an empty response");
    }
    console.log("answer:", answer);
    const totalTime = ((Date.now() - startTime) / 1000).toFixed(2);

    console.log("[AI] Answer generated successfully");
    console.log("[AI] Answer length:", answer.length, "characters");
    console.log("[AI] Model used:", data.model || model);
    console.log("[AI] Token usage:", data.usage || "Not available");
    console.log("[AI] Total AI processing time:", `${totalTime}s`);
    console.log("========================================\n");

    return {
      answer,
      usage: data.usage || null,
      model: data.model || model
    };

  } catch (error) {
    const totalTime = ((Date.now() - startTime) / 1000).toFixed(2);

    console.error("[AI] OPENROUTER REQUEST FAILED");
    console.error("[AI] Error:", error.message);
    console.error("[AI] Time before failure:", `${totalTime}s`);
    console.error("========================================\n");

    throw error;
  }
};
