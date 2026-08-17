import type { AgentState } from "@shared/types/index.js";

/**
 * Why an explicit state machine instead of just setting `run.state = "X"`
 * wherever convenient? Two reasons:
 *
 * 1. Invalid transitions become impossible instead of "shouldn't happen."
 *    E.g. you can't go from COMPLETED back to EXECUTING — that's a bug
 *    if it's ever attempted, and this throws instead of silently
 *    corrupting run state.
 * 2. It's the map you'd draw on a whiteboard in an interview anyway —
 *    having it as real code means the diagram and the implementation
 *    can never drift apart.
 */
const TRANSITIONS: Record<AgentState, AgentState[]> = {
  CREATED: ["PLANNING", "CANCELLED"],
  PLANNING: ["WAITING_FOR_APPROVAL", "EXECUTING", "FAILED", "CANCELLED"],
  WAITING_FOR_APPROVAL: ["EXECUTING", "CANCELLED"],
  EXECUTING: ["TESTING", "WAITING_FOR_APPROVAL", "FAILED", "RETRYING", "COMPLETED", "CANCELLED"],
  TESTING: ["EXECUTING", "COMPLETED", "FAILED", "RETRYING", "CANCELLED"],
  RETRYING: ["EXECUTING", "PLANNING", "FAILED", "CANCELLED"],
  FAILED: [], // terminal
  COMPLETED: [], // terminal
  CANCELLED: [], // terminal
};

export class InvalidTransitionError extends Error {
  constructor(from: AgentState, to: AgentState) {
    super(`Invalid agent state transition: ${from} -> ${to}`);
  }
}

export function canTransition(from: AgentState, to: AgentState): boolean {
  return TRANSITIONS[from].includes(to);
}

export function assertTransition(from: AgentState, to: AgentState): void {
  if (!canTransition(from, to)) {
    throw new InvalidTransitionError(from, to);
  }
}

export function isTerminal(state: AgentState): boolean {
  return TRANSITIONS[state].length === 0;
}
