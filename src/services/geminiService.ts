import { GoogleGenAI, Type } from "@google/genai";

// Initialize Gemini (Lazy)
let aiClient: GoogleGenAI | null = null;

function getAiClient() {
  if (!aiClient) {
    const apiKey = (process.env as any).GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not set. Please configure it in the Secrets panel.");
    }
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
}

export async function extractDataFromPdf(file: File) {
  const base64Pdf = await fileToBase64(file);
  const ai = getAiClient();
  const model = "gemini-3-flash-preview";

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        parts: [
          {
            text: `Extract all call records from this telecom billing report.
            Return a JSON object with:
            {
              "accountNumber": "string",
              "billingPeriod": "string",
              "records": [
                {
                  "date": "YYYY-MM-DD",
                  "time": "HH:MM:SS",
                  "to": "string",
                  "duration": number,
                  "amount": number,
                  "callType": "string",
                  "isAnomaly": boolean,
                  "anomalyReason": "string"
                }
              ]
            }`,
          },
          {
            inlineData: {
              mimeType: "application/pdf",
              data: base64Pdf,
            },
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          accountNumber: { type: Type.STRING },
          billingPeriod: { type: Type.STRING },
          records: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                date: { type: Type.STRING },
                time: { type: Type.STRING },
                to: { type: Type.STRING },
                duration: { type: Type.NUMBER },
                amount: { type: Type.NUMBER },
                callType: { type: Type.STRING },
                isAnomaly: { type: Type.BOOLEAN },
                anomalyReason: { type: Type.STRING },
              },
              required: ["date", "time", "to", "duration", "amount", "callType"],
            },
          },
        },
        required: ["accountNumber", "billingPeriod", "records"],
      },
    },
  });

  if (!response.text) {
    throw new Error("Failed to extract data from PDF");
  }

  return JSON.parse(response.text);
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64String = (reader.result as string).split(",")[1];
      resolve(base64String);
    };
    reader.onerror = (error) => reject(error);
  });
}
