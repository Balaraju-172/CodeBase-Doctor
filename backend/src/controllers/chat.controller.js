
import { searchRepository } from "../utils/ragClient.js";
import { generateAIResponse } from "../config/ai.js";


export const chatWithRepository = async (req, res) => {

    const startTime = Date.now();

    const log = (message) => {
        const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);

        console.log(`[CHAT +${elapsed}s] ${message}`);
    };

    try {

        const { owner, repo } = req.params;
        const { question, history = [] } = req.body;

        const repository = `${owner}/${repo}`;

        console.log("\n");
        console.log("========================================");
        console.log("NEW REPOSITORY CHAT REQUEST");
        console.log("Repository:", repository);
        console.log("Time:", new Date().toLocaleTimeString());
        console.log("========================================");

        // ------------------------------------
        // STEP 1: Validate question
        // ------------------------------------

        log("STEP 1: Validating user question...");

        if (!question?.trim()) {

            log("ERROR: Question is empty");

            return res.status(400).json({
                success: false,
                message: "Question is required"
            });
        }

        log("Question received successfully");
        log(`Question: ${question}`);
        log(`Previous conversation messages: ${history.length}`);


        // ------------------------------------
        // STEP 2: Retrieve relevant code
        // ------------------------------------

        log("STEP 2: Starting repository search...");

        const ragStartTime = Date.now();

        const ragResult = await searchRepository(
            owner,
            repo,
            question
        );

        const ragTime = (
            (Date.now() - ragStartTime) / 1000
        ).toFixed(2);

        log(`Repository search completed in ${ragTime}s`);

        // Validate RAG response
        if (!ragResult || !Array.isArray(ragResult.results)) {

            throw new Error(
                "Invalid response received from RAG service"
            );
        }

        log(`Relevant code chunks retrieved: ${ragResult.results.length}`);


        // ------------------------------------
        // STEP 3: Generate repository context
        // ------------------------------------

        log("STEP 3: Generating repository context...");

        const context = ragResult.results
            .map((chunk) => `
File: ${chunk.file_path}
Lines: ${chunk.start_line}-${chunk.end_line}

${chunk.content}
`)
            .join("\n\n");

        log("Repository context generated successfully");
        log(`Context length: ${context.length} characters`);


        // ------------------------------------
        // STEP 4: Prepare system prompt
        // ------------------------------------

        log("STEP 4: Preparing AI system prompt...");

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

        log("System prompt prepared successfully");


        // ------------------------------------
        // STEP 5: Call OpenRouter
        // ------------------------------------

        log("STEP 5: Sending repository context to AI...");

        const aiStartTime = Date.now();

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

        const aiTime = (
            (Date.now() - aiStartTime) / 1000
        ).toFixed(2);

        log(`AI response received in ${aiTime}s`);
        log(`Generated answer length: ${result.answer.length} characters`);


        // ------------------------------------
        // STEP 6: Prepare response
        // ------------------------------------

        log("STEP 6: Preparing final response...");

        const sources = ragResult.results.map((chunk) => ({
            file_path: chunk.file_path,
            start_line: chunk.start_line,
            end_line: chunk.end_line
        }));

        log(`Sources attached: ${sources.length}`);


        // ------------------------------------
        // STEP 7: Send response to frontend
        // ------------------------------------

        const totalTime = (
            (Date.now() - startTime) / 1000
        ).toFixed(2);

        log(`CHAT COMPLETED SUCCESSFULLY in ${totalTime}s`);

        console.log("========================================");
        console.log("\n");

        return res.status(200).json({
            success: true,
            data: {
                answer: result.answer,
                sources
            }
        });

    } catch (error) {

        console.error("\n");
        console.error("========================================");
        console.error("REPOSITORY CHAT FAILED");
        console.error("Error:", error.message);

        const totalTime = (
            (Date.now() - startTime) / 1000
        ).toFixed(2);

        console.error("Failed after:", `${totalTime}s`);
        console.error("========================================");
        console.error("\n");

        return res.status(500).json({
            success: false,
            message: error.message || "Failed to generate repository answer"
        });
    }
};
