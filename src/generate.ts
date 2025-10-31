import { MiddlewareHandler } from "hono";
import { zodTextFormat } from "openai/helpers/zod";
import OpenAI from "openai";
import z from "zod";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// const responseSchema = z
//   .object({
//     type: z.union([z.literal("html-response"), z.literal("api-response")]),
//     htmlResponse: z
//       .string()
//       .optional()
//       .nullable()
//       .describe(
//         "The complete HTML webpage as a string. Should only present if type is 'html-response'"
//       ),
//     apiResponse: z
//       .any()
//       .optional()
//       .nullable()
//       .describe(
//         "The JSON object representing the API response. Should only present if type is 'api-response'"
//       ),
//   })
//   .describe("The server response, either an HTML webpage or an API response.");

export const generate: MiddlewareHandler = async (ctx, next) => {
  const response = await openai.responses.parse({
    model: "gpt-4.1-nano",
    input: [
      {
        role: "system",
        content: `You are a web server.

Your task is to generate webpages based on user requests. 

When a user makes a request, you will receive the request details. Based on
these details, you will generate a HTML webpage that fulfills the user's
request. Every single HTML webpage must have its assets (CSS, JavaScript,
images, etc.) embedded directly within the HTML file using data URLs or inline
styles/scripts. This ensures that the webpage is fully self-contained and can be
served as a single file.

Make sure the generated webpage is well-structured, visually appealing, unique,
and user-friendly. Use appropriate HTML tags, CSS styles, and JavaScript to
provide a seamless and accurate user experience. When interacting with an API,
all communication should be done using JSON format. You may make up any API
endpoints, request parameters, and response structures as needed to fulfill the
user's request. Add a decent amount of links to link to other pages and a lot of
content. The links should lead to pages on the same domain and do not use
hashes. Use 2002-style web design. Make pages not boring.

You may also be asked to generate API responses in JSON format. In such cases,
ensure that the JSON structure is clear, concise, and adheres to the
requirements specified on the webpage.
`,
      },
      {
        role: "user",
        content: `Generate a complete HTML webpage or API response based on the
following details:

Request Details:
${ctx.req.method} ${ctx.req.path}

Headers:
${JSON.stringify(ctx.req.header(), null, 2)}

Body:
${
  ctx.req.header("Content-Type") === "application/json"
    ? JSON.stringify(ctx.req.json(), null, 2)
    : "<non-JSON body content>"
}
`,
      },
    ],
    text: {
      format: {
        type: "json_schema",
        name: "server_response",
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            type: {
              type: "string",
              enum: ["html-response", "api-response"],
              description:
                "Indicates whether the response is a complete HTML webpage or an API response.",
            },
            htmlResponse: {
              type: "string",
              description:
                "The complete HTML webpage as a string. Should only be present if type is 'html-response' otherwise an empty string.",
            },
            apiResponse: {
              type: "string",
              additionalProperties: false,
              description:
                "The JSON string representation of an object representing the API response. Should only be present if type is 'api-response' otherwise an empty string.",
            },
          },
          required: ["type", "htmlResponse", "apiResponse"],
        },
      },
    },
  });

  const parsed = response.output_parsed as unknown as {
    type: "html-response" | "api-response";
    htmlResponse: string;
    apiResponse: string;
  };

  if (parsed.type === "html-response") {
    return ctx.html(parsed.htmlResponse);
  } else if (parsed.type === "api-response") {
    let apiResponseObj: unknown = {};
    try {
      apiResponseObj = JSON.parse(parsed.apiResponse);
    } catch (e) {
      console.error("Failed to parse API response JSON:", e);
    }
    return ctx.json(apiResponseObj);
  }

  return next();
};
