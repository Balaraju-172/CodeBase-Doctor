
import { searchRepository } from '../utils/ragClient.js';
// Keep your existing generateAIResponse import too.
import { generateAIResponse } from '../config/ai.js';
export const chatWithRepository = async (req, res) => {
    try {
        const { owner, repo } = req.params;
        const { question, history = [] } = req.body;

        if (!question?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Question is required"
            });
        }

        console.log("BEFORE SEARCH");

        const ragResult = await searchRepository(
            owner,
            repo,
            question
        );

        console.log("AFTER SEARCH:", ragResult);

        // Extract retrieved code chunks
        const context = ragResult.results
            .map((chunk) => `
File: ${chunk.file_path}
Lines: ${chunk.start_line}-${chunk.end_line}

${chunk.content}
`)
            .join("\n\n");

        console.log("CONTEXT GENERATED");

        const result = await generateAIResponse([
            {
                role: "system",
                content: `Answer using this repository context:

${context}`
            },
            ...history,
            {
                role: "user",
                content: question
            }
        ]);
        console.log("AI RESPONSE GENERATED:", result.answer);

        return res.json({
            success: true,
            data: {
                answer: result.answer,
                sources: ragResult.results.map((chunk) => ({
                    file_path: chunk.file_path,
                    start_line: chunk.start_line,
                    end_line: chunk.end_line
                }))
            }
        });

    } catch (error) {
        console.error("CHAT CONTROLLER ERROR:", error);

        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
