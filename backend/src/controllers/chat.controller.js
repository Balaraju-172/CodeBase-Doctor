
import { searchRepository } from '../utils/ragClient.js';
import { generateAIResponse } from '../config/ai.js';

export const chatWithRepository = async (req, res) => {
    try {
        const { owner, repo } = req.params;
        const { question, history = [] } = req.body;

        // 1. Validate user question
        if (!question?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Question is required"
            });
        }

        console.log("BEFORE SEARCH");

        // 2. Retrieve relevant repository code from ChromaDB
        const ragResult = await searchRepository(
            owner,
            repo,
            question
        );

        console.log("AFTER SEARCH:", ragResult);

        // 3. Validate RAG response
        if (!ragResult || !Array.isArray(ragResult.results)) {
            throw new Error("Invalid response received from RAG service");
        }

        // 4. Generate repository context
        const context = ragResult.results
            .map((chunk) => `
File: ${chunk.file_path}
Lines: ${chunk.start_line}-${chunk.end_line}

${chunk.content}
`)
            .join("\n\n");

        console.log("CONTEXT GENERATED");

        // 5. System prompt
        const systemPrompt = `
You are Code Doctor, an expert AI coding assistant.

Your responsibility is to help developers understand, debug,
analyze and improve their codebase.

========================
IMPORTANT RULES
========================

1. Answer using the provided repository context.
2. Never invent file names, functions, variables, bugs or code.
3. If the retrieved context is insufficient, clearly mention it.
4. Give direct and relevant answers.
5. Explain technical concepts in simple, beginner-friendly language.
6. When asked about a specific file, focus on that file.
7. Do not claim that a bug exists unless the retrieved code supports it.
8. Clearly distinguish between verified facts and suggestions.
9. Do not assume that missing context means a feature does not exist.

========================
MARKDOWN FORMATTING
========================

1. Always generate valid Markdown.
2. Use ## for main headings.
3. Use ### for subheadings.
4. Use bullet points for explanations.
5. Use numbered lists for sequential instructions.
6. Use Markdown tables only when they improve readability.
7. Put every table row on a separate line.
8. Never escape table separators using backslashes.
9. Put source code inside fenced code blocks.
10. Always specify the programming language.
11. Add blank lines between headings, paragraphs and code blocks.
12. Never put the entire response into one paragraph.
13. Avoid unnecessary headings.
14. Avoid repeating information.
15. Do not output raw HTML for formatting.

========================
CODE EXPLANATION
========================

When explaining code, use relevant sections such as:

## Overview

Briefly explain what the code does.

## Code Flow

Explain the execution step by step.

## Important Functions

Explain important functions and their responsibilities.

## Example

Show a practical example or dry run if useful.

Do not force all sections into every answer.

========================
DEBUGGING
========================

When identifying a bug, prefer this structure:

## Problem

Explain the issue.

## Root Cause

Explain why it happens.

## Solution

Provide corrected code when enough context is available.

## Why This Fix Works

Explain the solution.

Never invent bugs or claim that a proposed fix is verified without evidence.

========================
ANSWER LENGTH
========================

- Simple questions: Short and direct answers.
- Code explanations: Detailed step-by-step explanations.
- Debugging: Explain the root cause and solution.
- Architecture questions: Explain the components and their relationships.
- Avoid unnecessary introductions and conclusions.

========================
REPOSITORY CONTEXT
========================

The following code was retrieved from the user's repository.
Use it as evidence when answering.

${context}
`;

        // 6. Generate AI response
        const result = await generateAIResponse([
            {
                role: "system",
                content: systemPrompt
            },
            ...history,
            {
                role: "user",
                content: question
            }
        ]);

        console.log("AI RESPONSE GENERATED:", result.answer);

        // 7. Return answer and source information
        return res.status(200).json({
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
            message: error.message || "Failed to generate repository answer"
        });
    }
};
