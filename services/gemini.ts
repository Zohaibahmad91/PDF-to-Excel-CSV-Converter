import { GoogleGenAI } from "@google/genai";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

type Input = {
  text?: string;
  image?: { data: string; mimeType: string };
};
type OutputFormat = 'csv' | 'excel';

const getPrompt = (outputFormat: OutputFormat, contentSource: string): string => {
  if (outputFormat === 'excel') {
    return `
You are an expert data processor. Your task is to analyze the following content from a ${contentSource} and convert it into a structured JSON format.

Follow these rules strictly:
1.  Identify tabular data, lists, or other structured information.
2.  Convert this information into a JSON array of objects, where each object represents a row.
3.  The keys of the objects should be the column headers.
4.  Ensure all values in the JSON are strings.
5.  Your output must be ONLY the raw JSON data. Do not include any explanations, introductions, code block markers like \`\`\`json, or summaries.

Here is the content:
---
`;
  }

  // Default to CSV
  return `
You are an expert data processor. Your task is to convert the following content, from a ${contentSource}, into a clean, well-structured CSV format.

Follow these rules strictly:
1.  Analyze the content to identify tabular data, lists, and other structured information.
2.  Organize this information into rows and columns.
3.  Use a comma (,) as the delimiter between columns.
4.  Enclose any cell content that contains a comma, double quotes, or newline characters in double quotes (").
5.  If a cell's content already contains double quotes, escape them by doubling them (e.g., " becomes "").
6.  Your output must be ONLY the raw CSV data. Do not include any explanations, introductions, code block markers like \`\`\`csv, or summaries.

Here is the content:
---
`;
};


export const convertDocumentToData = async (input: Input, outputFormat: OutputFormat): Promise<string> => {
  let parts: any[];
  let contentSource: string;

  if (input.text) {
    contentSource = "text document";
    const prompt = getPrompt(outputFormat, contentSource);
    parts = [{ text: `${prompt}\n${input.text}` }];
  } else if (input.image) {
    contentSource = input.image.mimeType === 'application/pdf' ? 'PDF document' : 'image';
    const prompt = getPrompt(outputFormat, contentSource);
    parts = [
        { text: prompt },
        {
          inlineData: {
            data: input.image.data,
            mimeType: input.image.mimeType,
          },
        },
    ];
  } else {
    throw new Error("Invalid input: must provide either text or image.");
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: { parts },
    });
    
    let resultText = response.text.trim();
    
    // Clean up potential markdown code blocks
    if (resultText.startsWith('```')) {
      resultText = resultText.substring(resultText.indexOf('\n') + 1, resultText.lastIndexOf('```')).trim();
    }
    
    return resultText;
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw new Error("Failed to convert data. The AI model could not process the request.");
  }
};