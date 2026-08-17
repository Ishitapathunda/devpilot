# API

All routes are prefixed `/api`. Protected routes require `Authorization: Bearer <token>`.

## Auth
| Method | Path | Notes |
|---|---|---|
| POST | `/auth/register` | rate-limited 20/15min |
| POST | `/auth/login` | rate-limited 20/15min |
| POST | `/auth/logout` | stateless — no-op server-side |
| GET | `/auth/me` | protected |

## Projects
| Method | Path |
|---|---|
| GET / POST | `/projects` |
| GET / DELETE | `/projects/:id` |

## Chat (simple Q&A with tool calling)
| Method | Path |
|---|---|
| GET / POST | `/projects/:projectId/chat` |

## Agent runs
| Method | Path | Notes |
|---|---|---|
| GET / POST | `/projects/:projectId/runs` | POST returns 202 immediately, run executes async |
| GET | `/runs/:id` | full detail: plan, toolCalls, approvals, fileChanges |
| GET | `/runs/:id/stream` | SSE — auth via `?token=` query param, not header |
| POST | `/runs/:id/approve` | approves the pending write, resumes the run |
| POST | `/runs/:id/reject` | rejects, resumes with the rejection as context |
| POST | `/runs/:id/cancel` | |

## Documents (RAG)
| Method | Path | Notes |
|---|---|---|
| GET / POST | `/projects/:projectId/documents` | 503 if `VOYAGE_API_KEY` unset |

## Evaluation
| Method | Path |
|---|---|
| GET | `/projects/:projectId/evaluation` |

All error responses: `{ "error": "message" }` with an appropriate status code.
