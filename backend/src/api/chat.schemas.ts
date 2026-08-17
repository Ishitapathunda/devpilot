import { z } from "zod";

export const sendChatMessageSchema = z.object({
  content: z.string().trim().min(1, "Message cannot be empty").max(10_000, "Message is too long"),
});

export type SendChatMessageInput = z.infer<typeof sendChatMessageSchema>;
