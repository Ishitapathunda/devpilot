import { describe, it, expect } from "vitest";
import { canTransition, assertTransition, isTerminal, InvalidTransitionError } from "../src/agents/state-machine.js";

describe("agent state machine", () => {
  it("allows the standard happy-path progression", () => {
    expect(canTransition("CREATED", "PLANNING")).toBe(true);
    expect(canTransition("PLANNING", "EXECUTING")).toBe(true);
    expect(canTransition("EXECUTING", "TESTING")).toBe(true);
    expect(canTransition("TESTING", "COMPLETED")).toBe(true);
  });

  it("allows pausing for approval mid-execution and resuming", () => {
    expect(canTransition("EXECUTING", "WAITING_FOR_APPROVAL")).toBe(true);
    expect(canTransition("WAITING_FOR_APPROVAL", "EXECUTING")).toBe(true);
  });

  it("rejects skipping straight from CREATED to COMPLETED", () => {
    expect(canTransition("CREATED", "COMPLETED")).toBe(false);
  });

  it("rejects leaving a terminal state", () => {
    expect(canTransition("COMPLETED", "EXECUTING")).toBe(false);
    expect(canTransition("FAILED", "RETRYING")).toBe(false);
  });

  it("assertTransition throws InvalidTransitionError for a bad transition", () => {
    expect(() => assertTransition("COMPLETED", "EXECUTING")).toThrow(InvalidTransitionError);
  });

  it("correctly identifies terminal states", () => {
    expect(isTerminal("COMPLETED")).toBe(true);
    expect(isTerminal("FAILED")).toBe(true);
    expect(isTerminal("CANCELLED")).toBe(true);
    expect(isTerminal("EXECUTING")).toBe(false);
  });
});
