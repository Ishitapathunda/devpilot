import { createTwoFilesPatch } from "diff";

export function computeDiff(filePath: string, oldContent: string, newContent: string): string {
  return createTwoFilesPatch(filePath, filePath, oldContent, newContent, "before", "after");
}
